// Owner capabilities stay in memory only while this tab has an active admin session.
(function () {
  'use strict';
  function watchAdminSession(onExpire, environment = globalThis) {
    const idleLimit = 30 * 60 * 1000, absoluteLimit = 8 * 60 * 60 * 1000;
    const win = environment.window, doc = environment.document;
    const wallStart = environment.Date.now(), steadyStart = environment.performance.now();
    const activityEvents = ['pointerdown', 'keydown', 'touchstart'];
    const capture = {capture:true, passive:true};
    let stopped = false, timer, lastActivity = 0, lastElapsed = 0;
    // A backward clock adjustment cannot extend either deadline. The wall clock
    // also accounts for sleep on platforms whose performance clock pauses.
    function elapsed() {
      lastElapsed = Math.max(lastElapsed, environment.Date.now() - wallStart,
        environment.performance.now() - steadyStart);
      return lastElapsed;
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      environment.clearTimeout(timer);
      for (const name of activityEvents) win.removeEventListener(name, activity, capture);
      win.removeEventListener('focus', resume, true);
      win.removeEventListener('pageshow', resume, true);
      doc.removeEventListener('visibilitychange', resume, true);
    }
    function check() {
      if (stopped) return false;
      const age = elapsed();
      const reason = age >= absoluteLimit ? 'admin-absolute' :
        age - lastActivity >= idleLimit ? 'admin-idle' : '';
      if (!reason) return true;
      stop();
      onExpire(reason);
      return false;
    }
    function arm() {
      environment.clearTimeout(timer);
      const age = elapsed();
      timer = environment.setTimeout(resume, Math.max(1, Math.min(
        absoluteLimit - age, idleLimit - (age - lastActivity))));
    }
    function activity(event) {
      // Check before accepting activity, including the first input after sleep.
      if (!check() || event.isTrusted !== true || doc.hidden) return;
      lastActivity = elapsed();
      arm();
    }
    function resume() {
      if (check()) arm();
    }
    for (const name of activityEvents) win.addEventListener(name, activity, capture);
    win.addEventListener('focus', resume, true);
    win.addEventListener('pageshow', resume, true);
    doc.addEventListener('visibilitychange', resume, true);
    arm();
    return stop;
  }
  if (typeof window !== 'undefined') window.watchExamAdminSession = watchAdminSession;
  if (typeof module === 'object' && module.exports) module.exports = watchAdminSession;
})();
