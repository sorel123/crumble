// Crumble — Native bridge (Capacitor iPhone app). A no-op everywhere else.
// Plain script, loaded in order by index.html; shares globals with the other js/ files.
// The web build never touches Capacitor: `Native.on()` is false in a browser, so every call returns at once.
// Inside the app, Capacitor injects window.Capacitor and the native plugins (Haptics, later Game Center);
// they are looked up at call time so nothing here can fail at load.
const Native={
  on(){ const c=window.Capacitor; return !!(c && c.isNativePlatform && c.isNativePlatform()); },
  plugin(name){ const c=window.Capacitor; return this.on() && c.Plugins && c.Plugins[name] || null; }
};

/* ═══════ haptics: the game's sound events, felt. One pattern per moment, the strongest one wins ═══════ */
// kind -> [priority, pattern]. A pattern is a list of steps [ms from its start, style]: style is an impact (LIGHT, MEDIUM,
// HEAVY), a notification (SUCCESS, WARNING) or a number, a continuous rumble that many ms long (Haptics.vibrate, which
// on iOS plays a Core Haptics continuous event of that duration). A function pattern is given the event's arguments.
// A line clear is one HEAVY per line (at most HAP_CLEAR_MAX), HAP_CLEAR_GAP apart, so it is felt apart from a placement's single MEDIUM.
const hapLines=n=>Array.from({length:clamp(Math.round(n)||1,1,CFG.HAP_CLEAR_MAX)},(_,k)=>[k*CFG.HAP_CLEAR_GAP,'HEAVY']);
const hapThen=(p,t)=>[...p,[p[p.length-1][0]+CFG.HAP_CLEAR_GAP,t]];   // one more step a gap after the pattern's last
const HAPTIC={
  pickup:    [1,[[0,'LIGHT']]],
  sputter:   [3,[[0,'LIGHT']]],
  cookie:    [3,[[0,'LIGHT']]],      // (cookie) Crumb eats a cookie from the board      // (stakes) the streak's last life: a light tap instead of the drop's thump
  place:     [2,[[0,'MEDIUM']]],
  clear:     [3,a=>hapLines(a[0])],                                       // Sfx.clear(lines, beat)
  combo:     [4,a=>a[0]>=CFG.BIG_COMBO?hapThen(hapLines(a[1]),CFG.HAP_RUMBLE):hapLines(a[1])],   // Sfx.combo(combo, lines, beat): a big combo closes with a rumble
  deny:      [3,[[0,'WARNING']]],
  rescue:    [5,[[0,'SUCCESS']]],
  praise:    [5,[[0,'SUCCESS']]],
  achieve:   [5,[[0,'SUCCESS']]],
  bonusReady:[5,[[0,'SUCCESS']]],
  star:      [6,[[0,'HEAVY']]],
  phew:      [6,[[0,'SUCCESS']]],
  bonusStart:[6,[[0,'HEAVY']]],
  fanfare:   [7,[[0,'SUCCESS'],[140,'SUCCESS']]],
  sweep:     [7,()=>hapThen([[0,'HEAVY'],[140,'MEDIUM']],CFG.HAP_SWEEP_RUMBLE)],   // the biggest thing the board does ends in the longest rumble
  goldenWin: [7,[[0,'SUCCESS'],[140,'SUCCESS']]],
  avaGo:     [2,[[0,'HEAVY']]]                          // (top tier) the board lets go: one pulse, weak enough never to cut a clear's or a chain's pattern
};
const NOTIFY={SUCCESS:1,WARNING:1,ERROR:1};
const HAP_LINES={clear:1,combo:1}, HAP_SOFT={praise:1,achieve:1,bonusReady:1};   // (top tier) see haptic()
// hapQ: this tick's strongest moment; hapPlaced: a placement came in the same tick; hapRun: the pattern still playing {p, timer}
let hapQ=null, hapPlaced=false, hapRun=null, hapLast=0;
function haptic(kind,...a){                             // called from the same places that call Sfx, via sfxEvent/Sfx.pickup/Sfx.place, with the sound's arguments
  if(!CFG.HAPTICS || !Native.on()) return;
  const d=HAPTIC[kind]; if(!d) return;
  if(kind==='praise' && !(a[0]>=3)) return;             // small praise is just a word on screen, like its sound
  const beat=kind==='clear'?a[1]:kind==='combo'?a[2]:0;   // a clear's pattern starts on its beat (the pop), as its sound does
  const e={kind,p:d[0],steps:typeof d[1]==='function'?d[1](a):d[1],at:Math.max(0,(+beat||0)*1000)};
  if(kind==='place') hapPlaced=true;
  if(!hapQ){ hapQ=e; queueMicrotask(hapFlush); }        // everything in one tick -> only the biggest (but see hapFlush: a placement that clears keeps its thump)
  else if(HAP_SOFT[kind]&&HAP_LINES[hapQ.kind]){ if(e.steps.length===1) hapQ.after=e; }   // (top tier) a word on screen (praise, a goal) in the same moment as a line clear waits for the clear's pattern, never takes it away
  else if(HAP_LINES[kind]&&HAP_SOFT[hapQ.kind]){ if(hapQ.steps.length===1) e.after=hapQ; hapQ=e; }
  else if(e.p>hapQ.p) hapQ=e;
}
function hapFlush(){
  const e=hapQ, placed=hapPlaced; hapQ=null; hapPlaced=false; if(!e) return;
  if(hapRun){                                           // a pattern still playing: a weaker moment is dropped, a far stronger one (or another like it) cuts the rest off...
    if(e.p<hapRun.p) return;
    if(e.p>hapRun.p&&e.p<6&&e.steps.length===1){ if(!hapRun.after||e.p>hapRun.after.p) hapRun.after=e; return; }   // ...and a single buzz just above it (a goal reached, a big praise word) waits for the pattern's end, so a clear's pulses are never cut short by it
    hapStop();
  }
  let steps=e.steps.map(([t,s])=>[t+e.at,s]);
  if(placed&&(e.kind==='clear'||e.kind==='combo'))       // a piece that lands and clears: the thump at once, then the clear, far enough behind to be felt apart
    steps=[...HAPTIC.place[1],...e.steps.map(([t,s])=>[t+Math.max(e.at,CFG.HAP_AFTER_PLACE),s])];
  hapPlay(e.p,steps.sort((x,y)=>x[0]-y[0]));
  if(e.after&&hapRun) hapRun.after=e.after;            // (top tier) a word that came with the clear follows it
}
// Each step is timed from the one before (not all from the start), so a busy frame that holds one back never bunches it into the next.
function hapPlay(p,steps){
  const run={p,timer:0,after:null}; hapRun=run;
  const go=k=>{
    if(hapRun!==run) return;
    if(k===steps.length-1){ hapRun=null; if(run.after){ const e=run.after; setTimeout(()=>{ if(!hapRun) hapPlay(e.p,e.steps); },CFG.HAP_CLEAR_GAP); } }
    hapStep(steps[k][1]);
    if(hapRun===run) run.timer=setTimeout(go,steps[k+1][0]-steps[k][0],k+1);
  };
  if(steps[0][0]>0) run.timer=setTimeout(go,steps[0][0],0); else go(0);
}
function hapStop(){ if(hapRun){ clearTimeout(hapRun.timer); hapRun=null; } }
function hapStep(s){
  if(!CFG.HAPTICS || !Native.on()){ hapStop(); return; } // switched off mid-pattern: the rest is dropped
  const now=performance.now(); if(now-hapLast<35) return;   // never a machine-gun stutter
  hapLast=now; hapFire(s);
}
function hapFire(t){                                    // t: an impact style, a notification type, or a rumble's length in ms
  const h=Native.plugin('Haptics'); if(!h) return;
  try{ (typeof t==='number'?h.vibrate({duration:t}):NOTIFY[t]?h.notification({type:t}):h.impact({style:t}))?.catch?.(()=>{}); }catch(e){}
}

// (C1) The drag's slot tick: Haptics selection API (selectionStart .. selectionChanged .. selectionEnd), at most one per 40 ms.
let hapSelOn=false, hapSelLast=0;
function hapSelect(k){
  if(!CFG.HAPTICS || !Native.on()) return;
  const h=Native.plugin('Haptics'); if(!h) return;
  try{
    if(k==='start'){ hapStop();                         // (top tier) a new pickup cuts off a clear's pattern still playing: the hand is on the next piece
      if(!hapSelOn){ hapSelOn=true; h.selectionStart()?.catch?.(()=>{}); } }
    else if(k==='end'){ if(hapSelOn){ hapSelOn=false; h.selectionEnd()?.catch?.(()=>{}); } }
    else if(hapSelOn){ const now=performance.now(); if(now-hapSelLast<CFG.SLOT_TICK_MS) return; hapSelLast=now; h.selectionChanged()?.catch?.(()=>{}); }
  }catch(e){}
}

/* ═══════ Game Center (plan 5.3): leaderboards and achievements, iPhone app only ═══════
   Quiet: no sign-in sheet. The only buttons are "🏆 Leaderboards" (1.1 F) on the game-over card (Endless, and Daily
   while CFG.GC_DAILY_BOARD is on) and in Settings' footer, and they show only in the app while signed in (gcButtons). If the phone is signed in to Game Center, scores and reached goals
   go up in the background and show in Apple's Games app; otherwise nothing happens. The ids below must match
   the ones made in App Store Connect (tools/gc-setup.mjs). */
const GC={
  BEST:'crumble.endless.best',            // classic leaderboard, all-time: the Endless best
  DAILY:'crumble.daily',                  // recurring leaderboard, resets daily: today's Daily score (only with CFG.GC_DAILY_BOARD)
  ach:id=>'crumble.goal.'+id.replace(':','.'),   // a goal rung "lines:25" -> achievement "crumble.goal.lines.25"
  on:false, sent:new Set()
};
function gcCall(method,arg){
  const p=Native.plugin('GameCenter'); if(!p) return Promise.resolve(null);
  try{ return p[method](arg).catch(()=>null); }catch(e){ return Promise.resolve(null); }
}
function gcStart(){                                  // once at launch, from main.js
  if(!Native.on()) return;
  gcCall('signIn').then(r=>gcSet(r));
  try{ Native.plugin('GameCenter')?.addListener('change',gcSet); }catch(e){}   // signed in or out in Settings while running
  document.addEventListener('visibilitychange',()=>{                          // back from the background: ask again
    if(document.visibilityState==='visible') gcCall('status').then(gcSet);
  });
}
function gcSet(r){
  if(!r) return;
  const on=!!r.signedIn;
  if(on && !GC.on){ GC.sent.clear(); GC.on=true; gcSync(); }   // newly signed in (maybe another player): send it all again
  else GC.on=on;
  gcButtons();
}
// "🏆 Leaderboards" (1.1 F): opens Game Center's own dashboard over the game. Only while signed in, in the app.
function gcButtons(){
  const on=GC.on&&Native.on(), b=document.getElementById('gcOverBtn'), s=document.getElementById('gcSetBtn');
  if(b) b.hidden=!(on&&(mode==='endless'||(mode==='daily'&&CFG.GC_DAILY_BOARD)));
  if(s) s.hidden=!on;
}
function gcShow(){ if(GC.on) gcCall('show'); }
function gcSync(){                                   // the Endless best and every goal reached so far; cheap, idempotent
  if(!GC.on) return;
  if(best>0) gcCall('submitScore',{id:GC.BEST,score:best});
  const ids=[...goals.done].filter(id=>!GC.sent.has(id));
  if(ids.length) gcCall('unlock',{ids:ids.map(GC.ach)}).then(r=>{ if(r&&r.sent) ids.forEach(id=>GC.sent.add(id)); });
}
function gcDaily(sc){
  if(!CFG.GC_DAILY_BOARD) return;                    // held back for 1.0 (see CFG): the Daily score stays on the phone
  if(GC.on && sc>0) gcCall('submitScore',{id:GC.DAILY,score:sc});
}
