// Crumble — Save and resume (plan 3.3): the run, the best score and lifetime stats.
// Plain script, loaded in order by index.html; shares globals with the other js/ files.
/* ═══════ run snapshot ═══════
   snapshot() returns the whole run as plain JSON data; restore(o) puts it back and returns true, or false (and
   changes nothing) if the data does not look right. Both are pure with respect to storage. saveRun()/loadRun() are the
   localStorage side. Not captured: effects in flight (they are cosmetic) and a live transformation (it ends on resume). The bonus meter and a live bonus (trays left, points it added) are kept (plan 6.2).
   restore() never deals an opening: the saved board and tray are exactly what the player left. */
const STATS_STORE='crumble.stats';   // the run's own key depends on the mode (modes.js: runStore)
function snapshot(){
  return {
    v:1,
    grid:grid.map(r=>r.map(g=>g?g.gi:-1)),
    tray:tray.map(t=>t?{s:t.s.star?-1:SHAPES.indexOf(t.s),gi:t.gi}:null),
    score, combo, tension, sweepCool, trayNo, rescuesUsed, bestBeaten, lastTier,
    carry:carry.map(s=>SHAPES.indexOf(s)).filter(i=>i>=0),
    golden:golden?{want:{...golden.want},got:{...golden.got},pts:golden.pts}:null,   // copies, so the snapshot does not move while the live hand goes on
    goldenNext, goldenCool, trayHadSweep, trayCombo, starForced, starCool, transformCool,
    bonusMeter, specialEnd, cn:toy.hot?1:0, cp:toy.hot?toy.pow:0,   // (toy) a charged crumb stays charged across a resume, and as strong (cp: toy.pow, the combo steps past the charge)
    pace:{...pace},
    td:{st:tide.st,n:tide.n,len:tide.len},          // (1.1 G) the coaster's stretch
    hm:{ph:hdeal.ph,n:hdeal.n,len:hdeal.len,f:hdeal.f||0,wp:hdeal.wp|0,wr:hdeal.wr|0,wa:hdeal.wa===undefined?99:hdeal.wa,wn:hdeal.wn|0,lk:hdeal.lk|0},          // the home dealer's coaster (DEALER_HOME)
    cv:{h:+curve.heat.toFixed(4)},                  // the study curve's luck dial (DEALER_CURVE)
    wave:{n:wave.n,at:wave.at,due:wave.due?1:0,setups:setups.map(u=>({...u,dealt:u.dealt?1:0})),closerNext:closerNext?1:0,chaseNext:chaseNext?1:0,chaseCool,sr:sweepRun?sweepRun.n:-1,closerCool,dryN,bigHist:bigHist.slice(),closerTray:closerTray?1:0,trayClear:trayClear?1:0,jn:jack.n,ja:jack.at},   // (7.3)                                 // (6.1) the dealer's phase, so resume keeps the rhythm
    lv:mode==='adventure'&&lvl?{id:lvl.id,lines:lv.lines,pieces:lv.pieces,combo:lv.combo,swept:lv.swept?1:0}:mode==='daily'||mode==='challenge'?{id:0,lines:lv.lines,pieces:lv.pieces,combo:0,swept:0}:null,
    dk:mode==='daily'?dk:null,   // (4.1) this level run's counters
    ch:mode==='challenge'&&chal?{seed:chal.seed,deal:chal.deal,won:chal.won,beat:chal.beat||0,bt:chal.beaten?1:0,
      pc:chal.pace?chal.pace.slice():null,fp:chal.fp||null,pa:chal.pa|0,pw:chal.pw|0}:null,   // (E1) the round's seed and its whole frozen deal; (pace) the player's pace so far, the friend's, the crumb's two lines
    bonus:bonus?{left:bonus.left,extra:bonus.extra}:null,
    jy:jJumps,                                        // (7.5b) sweeps this run: the journey sky's extra stages
    cb:chaseBest,                                     // (7.5e) the best this run chases (the live `best` is rewritten mid-run by saveStats)
    tl:tlSnap(),                                      // (7.5g) the timelapse's board pictures, capped (timelapse.js)
    dr:dareSnap(),                                    // (dares) this run's dare, its progress and how many it has had (dares.js)
    rc:rcSnap(),                                      // (report) the run's counters for Crumb's report card (flow.js)
    ck:cookieSnap(),                                  // (cookie) the cookie on the board: its cell, trays left, eaten this run, trays since the last (cookie.js)
    py:paySnap(),                                     // (pay) the cookies this run earned, by source, and the lines it put in the oven (pay.js)
    gd:guide?{n:guide.n,ln:guide.ln,sw:guide.sw?1:0,dn:guide.dn}:null   // (1.1 D) the guided first game's lesson
  };
}
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const isNum=v=>typeof v==='number'&&isFinite(v);
function validSnapshot(o){
  if(!o||o.v!==1||!Array.isArray(o.grid)||o.grid.length!==N||!Array.isArray(o.tray)||o.tray.length!==3) return false;
  if(!o.grid.every(r=>Array.isArray(r)&&r.length===N&&r.every(v=>isInt(v,-1,GEMS.length-1)))) return false;
  if(!o.tray.every(t=>t===null||(t&&isInt(t.s,-1,SHAPES.length-1)&&isInt(t.gi,0,GEMS.length-1)))) return false;
  if(!isInt(o.score,0,1e9)||!isInt(o.combo,0,1e4)||!isInt(o.trayNo,0,1e6)||!isInt(o.rescuesUsed,0,100)) return false;
  if(mode==='adventure'){ const l=o.lv; if(!(l&&LEVELS[l.id-1]&&isInt(l.lines,0,1e6)&&isInt(l.pieces,0,1e6)&&isInt(l.combo,0,1e4))) return false; }
  if(mode==='daily'&&!(typeof o.dk==='string'&&/^\d{4}-\d\d-\d\d$/.test(o.dk)&&o.lv&&isInt(o.lv.lines,0,1e6)&&isInt(o.lv.pieces,0,1e6))) return false;
  if(mode==='challenge'&&!(o.ch&&typeof o.ch.seed==='string'&&/^[\w-]{1,24}$/.test(o.ch.seed)&&validDeal(o.ch.deal)&&isInt(o.ch.won,0,3)&&o.lv&&isInt(o.lv.lines,0,1e6)&&isInt(o.lv.pieces,0,1e6))) return false;
  return isNum(o.tension)&&isNum(o.sweepCool);
}
function restore(o){
  if(!validSnapshot(o)) return false;
  cancelDeal(); clearRunFx(); stuck=false; hesVoid();   // a restored tray (resume) gives no hesitation sample
  grid=o.grid.map(r=>r.map(gi=>gi<0?null:{gi,t:1,f:0,l:0}));
  tray=o.tray.map(t=>t&&{s:t.s<0?STAR:SHAPES[t.s],gi:t.gi});
  score=o.score; combo=o.combo; comboMiss=0; tension=clamp(o.tension,0,1); sweepCool=Math.max(0,o.sweepCool|0); trayNo=o.trayNo;
  rescuesUsed=o.rescuesUsed; endsCounted=mode==='endless'&&o.rescuesUsed>0;   // (top tier) a run that used its Second chance already counted as finished
  bestBeaten=!!o.bestBeaten; lastTier=typeof o.lastTier==='string'?o.lastTier:'—';
  carry=(Array.isArray(o.carry)?o.carry:[]).filter(i=>isInt(i,0,SHAPES.length-1)).map(i=>SHAPES[i]);
  golden=o.golden&&o.golden.want&&o.golden.got?{want:{...o.golden.want},got:{...o.golden.got},pts:o.golden.pts|0}:null;
  goldenReplan(); goldenArrive=999;                  // the plan is not stored: it is worked out again from the board and the pieces left
  goldenNext=!!o.goldenNext; goldenCool=Math.max(0,o.goldenCool|0); trayHadSweep=!!o.trayHadSweep;
  trayCombo=o.trayCombo|0; starForced=!!o.starForced; starCool=isInt(o.starCool,0,1e3)?o.starCool:0; transformCool=Math.max(0,o.transformCool|0);
  chaseBest=isInt(o.cb,0,1e9)?o.cb:best;            // (7.5e) older saves: the stored best
  jJumps=isInt(o.jy,0,99)?o.jy:0;                   // (7.5b) older saves: no jumps, the stage follows the score
  const gd=o.gd; guide=gd&&isInt(gd.n,1,GUIDE_LESSONS.length)?{n:gd.n,ln:isInt(gd.ln,0,99)?gd.ln:0,sw:!!gd.sw,dn:isInt(gd.dn,0,7)?gd.dn:0}:null; guideIdleT=performance.now();   // (1.1 D) resume mid-guide
  tlLoad(o.tl);                                     // (7.5g) after the grid is back: an older save starts its timelapse here
  resetWorld(); transformCool=Math.max(0,o.transformCool|0);   // (resetWorld clears the cooldown)
  renderPips();
  bonusMeter=isInt(o.bonusMeter,0,1e4)?Math.min(o.bonusMeter,CFG.BONUS_METER):0; bonusTag=null;
  specialEnd=isInt(o.specialEnd,-99,1e6)?o.specialEnd:-99;
  toy.hot=o.cn===1&&mode==='endless'&&CFG.CRUMB_CANNON; toy.lastCombo=combo;
  toy.pow=toy.hot&&isInt(o.cp,0,999)?o.cp:0;          // its saved strength, never worked out again from the combo; older saves (no cp) resume at the plain charge
  dareLoad(o.dr);                                   // (dares) older saves have none: the run gets a fresh dare
  rcLoad(o.rc);                                     // (report) older saves: zeros
  payLoad(o.py);                                    // (pay) older saves: an empty tally
  cookieLoad(o.ck);                                 // (cookie) after the grid; bad data or an older save: no cookie
  const pc=o.pace, PH=['calm','building','edge','recovery','relief'];   // (6.1) older saves have none: start calm
  pace=pc&&PH.includes(pc.ph)&&isInt(pc.n,0,1e6)&&isInt(pc.hold,0,99)&&isInt(pc.len,0,99)?{ph:pc.ph,n:pc.n,hold:pc.hold,len:pc.len}:{ph:'calm',n:0,hold:0,len:0};
  resetWave(); const w=o.wave;                       // (7.3) older saves have none: a fresh wave
  if(w&&isInt(w.n,0,1e6)&&isInt(w.at,1,99)&&Array.isArray(w.setups)&&isInt(w.closerCool,0,99)&&isInt(w.dryN,0,1e6)&&Array.isArray(w.bigHist)){
    wave={n:w.n,at:w.at,due:!!w.due}; closerNext=!!w.closerNext; chaseNext=!!w.chaseNext; chaseCool=Math.min(Math.max(w.chaseCool|0,0),99); sweepRun=w.sr>=0&&w.sr<9?{n:w.sr|0}:null; closerCool=w.closerCool; dryN=w.dryN; closerTray=!!w.closerTray; trayClear=!!w.trayClear;
    if(isInt(w.jn,0,1e6)&&isInt(w.ja,1,99)) jack={n:w.jn,at:w.ja};   // (8.2) the jackpot clock; older saves start a fresh one
    bigHist=w.bigHist.filter(v=>isInt(v,0,3)).slice(-4);
    setups=w.setups.filter(u=>u&&isInt(u.k,0,SETUP_RECTS.length-1)&&isInt(u.r,0,N-1)&&isInt(u.c,0,N-1)&&isInt(u.age,0,99)).slice(0,3)
      .filter(u=>u.r+SETUP_RECTS[u.k].rows<=N&&u.c+SETUP_RECTS[u.k].cols<=N).map(u=>({k:u.k,r:u.r,c:u.c,age:u.age,dealt:!!u.dealt}));
  }
  const td=o.td; if(td&&(td.st==='easy'||td.st==='lean')&&isInt(td.n,0,99)&&isInt(td.len,0,99)) tide={st:td.st,n:td.n,len:td.len};   // (1.1 G) older saves: a fresh EASY stretch (resetWave)
  const hm=o.hm; if(hm&&['warm','win','gift','cool'].includes(hm.ph)&&isInt(hm.n,0,99)&&isInt(hm.len,0,99)) hdeal={ph:hm.ph==='gift'?'win':hm.ph,n:hm.n,len:hm.ph==='gift'?CFG.HOME_WIN_MAX:hm.len,f:isInt(hm.f,0,99)?hm.f:0,wp:isInt(hm.wp,0,2)?hm.wp:0,wr:isInt(hm.wr,0,99)?hm.wr:0,wa:isInt(hm.wa,0,99)?hm.wa:99,wn:isInt(hm.wn,0,1)?hm.wn:0,lk:isInt(hm.lk,0,1)?hm.lk:0};   // the home dealer's coaster (f, wp, wr, wn, lk: older saves 0, wa 99; an older save's gift string resumes as win mode); older saves: warm (resetWave)
  const cv=o.cv; if(cv&&typeof cv.h==='number'&&cv.h>=-1&&cv.h<=1) curve={heat:cv.h};   // the curve's luck dial; older saves: 0 (resetWave)
  roomNow=roomOf(packGrid(grid)); resetPressure(true);
  const b=o.bonus;                                  // a live bonus carries on with the trays it had left (the sky is back at once)
  if(b&&isInt(b.left,1,CFG.BONUS_TRAYS)&&isInt(b.extra,0,1e9)){
    bonus={left:b.left,extra:b.extra};
    curWorld='bonus'; ambient=spawnAmbient(worldDef('bonus').effect); ambientOld=[]; bgFrom='bonus'; bgT=1;
    resetLooks(true);
  }
  syncBonusChip();
  if(mode==='adventure'){ lvl=LEVELS[o.lv.id-1]; lv={lines:o.lv.lines,pieces:o.lv.pieces,combo:o.lv.combo,swept:!!o.lv.swept}; }
  if(mode==='daily'){ dk=o.dk; lv={lines:o.lv.lines,pieces:o.lv.pieces,combo:0,swept:false}; rndSrc=mulberry(hashStr(dailySeed(trayNo+'-resume'))); }
  chal=mode==='challenge'?{seed:o.ch.seed,deal:o.ch.deal,won:o.ch.won,beat:isInt(o.ch.beat,0,1e9)?o.ch.beat:0,beaten:!!o.ch.bt}:null; chDone=false;
  if(chal){                                         // (pace) an older save has none: no pace is recorded or shown for that round
    const pc=o.ch.pc; chal.pace=Array.isArray(pc)&&pc.length<=CH_TRAYS&&pc.every((v,i)=>isInt(v,0,1e9)&&(!i||v>=pc[i-1]))?pc.slice():null;
    chal.fp=chal.beat&&chPaceOk(o.ch.fp,chal.beat)?o.ch.fp.slice():null;
    chal.pa=isInt(o.ch.pa,-1,1)?o.ch.pa:0; chal.pw=isInt(o.ch.pw,0,3)?o.ch.pw:0;
  }
  if(chal){ chSeed=chal.seed; lv={lines:o.lv.lines,pieces:o.lv.pieces,combo:0,swept:false}; }
  shownScore=score; el('scoreVal').textContent=score; syncHud();
  el('startCard').hidden=true; el('overCard').hidden=true; state='play';
  updateDbg();
  if(tray.every(v=>!v)) dealLater(); else checkStuck();
  syncActions();
  return true;
}
/* ═══════ the board's own state ═══════
   No Undo and no mid-run Rescue (plan 7.1). `stuck` is only the landing wait: no tray piece fits, the pieces dim and
   "No moves" shows for a moment, then the run ends (checkStuck). */
let stuck=false;
let goldChipTxt='';
function syncGoldChip(){                          // (4.5c) what the golden hand still needs, always one short line under the tray
  const st=golden&&state==='play'&&!dealing?goldenState():null, c=el('goldChip');
  let txt='';
  if(st==='locked') txt='×'+(+CFG.GOLDEN_MULT.toFixed(1))+' locked in!';
  else if(st==='alive'){ const n=goldenLeft(golden); txt=golden.want.sweep&&!golden.got.lines?'Gold: clear the board for ×'+(+CFG.GOLDEN_MULT.toFixed(1)):'Gold: '+n+(n===1?' more line':' more lines')+' for ×'+(+CFG.GOLDEN_MULT.toFixed(1)); }
  else if(st==='dead') txt='×'+(+CFG.GOLDEN_PARTIAL.toFixed(1))+' for any clear';
  c.hidden=!txt;
  if(txt&&txt!==goldChipTxt){ c.textContent=txt; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  goldChipTxt=txt;
}
function syncActions(){
  const live=state==='play'&&!dealing;
  el('noMoves').hidden=!(stuck&&live);
  el('starNote').hidden=!(live&&!stats.starSeen&&tray.some(t=>t&&t.s.star));   // the very first star ever: one line, until the player has used one
  syncGoldChip();
  syncBonusChip();
}
let lastRunJson=null;
function saveRun(){
  if(mode==='lab') return;                                        // (Lab) a puzzle keeps no run: leaving it starts it again
  if(state!=='play'||dealing||tray.every(v=>!v)) return;          // mid-deal there is nothing consistent to keep; the deal saves when it ends
  try{ const j=JSON.stringify(snapshot()); if(j!==lastRunJson){ localStorage.setItem(runStore(mode),j); lastRunJson=j; } }catch(e){}
  saveStats();
}
function clearRun(m=mode){ lastRunJson=null; try{ localStorage.removeItem(runStore(m)); }catch(e){} }
function loadRun(){
  try{ const s=localStorage.getItem(runStore(mode)); if(!s) return false; const o=JSON.parse(s);
    if(mode==='daily'&&o&&o.dk!==dailyKey()){ if(o.dk&&/^\d{4}-\d\d-\d\d$/.test(o.dk)&&o.lv) recordDaily(o.dk,o.score|0,o.lv.lines|0); clearRun(); return false; }   // yesterday's unfinished Daily: its score counts, the run does not carry over
    return restore(o); }
  catch(e){ clearRun(); return false; }
}

/* ═══════ points boost migration (8.0) ═══════
   Scores became SCORE_SCALE times bigger. Everything already saved in the old size is multiplied once; `crumble.scale`
   remembers the scale the saves are in, so a reload never multiplies again (and a later scale change would only
   apply the ratio). Touches: best + total score, the Daily history, and the score fields of a saved run in each mode.
   A first install has nothing to scale and just records the scale. Adventure stars, lines and combos are not points. */
const SCALE_STORE='crumble.scale';
function migrateScale(){
  try{
    const prev=+localStorage.getItem(SCALE_STORE)||1;
    if(prev===SCORE_SCALE) return;
    const k=SCORE_SCALE/prev, up=n=>isInt(n,0,1e12)?Math.round(n*k):n;
    const edit=(key,fn)=>{ const raw=localStorage.getItem(key); if(!raw) return; try{ const o=JSON.parse(raw); if(o&&typeof o==='object'){ fn(o); localStorage.setItem(key,JSON.stringify(o)); } }catch(e){} };
    edit(STATS_STORE,o=>{ o.best=up(o.best); o.totalScore=up(o.totalScore); });
    edit('crumble.daily',o=>{ if(o.d&&typeof o.d==='object') for(const d in o.d) if(o.d[d]) o.d[d].s=up(o.d[d].s); });
    for(const m of ['endless','adventure','daily']) edit(runStore(m),o=>{
      o.score=up(o.score); if('cb' in o) o.cb=up(o.cb);
      if(o.golden) o.golden.pts=up(o.golden.pts);
      if(o.bonus) o.bonus.extra=up(o.bonus.extra);
    });
    localStorage.setItem(SCALE_STORE,String(SCORE_SCALE));
  }catch(e){}
}

/* ═══════ best score + lifetime stats — their own key, loaded before the unlock check ═══════ */
const stats={games:0,lines:0,placed:0,sweeps:0,bestCombo:0,totalScore:0,bonuses:0,starSeen:0,escapes:0,farStop:0,ends:0,fin:0};   // fin: 1 once a game of any kind has ended on screen (finMark): the daily present waits for it   // (top tier) ends: finished Endless games, for the introductions (CFG.INTRO_*)   // bonuses: bonus runs earned; farStop: (sky bite) the farthest Endless journey stop + 1 (0: none yet; older saves)
function finMark(){ if(!stats.fin){ stats.fin=1; saveStats(); } }   // every "this game is over": gameOver, levelWin, a judged Lab puzzle, a full Bakery jar
// stats from before `fin` (an older save or iCloud copy): what brought the present then still does
const finOld=(s,bst)=>s.ends>=1||s.games>=2||bst>0?1:0;
function saveStats(){
  try{ localStorage.setItem(STATS_STORE,JSON.stringify({v:1,best:Math.max(best,state==='play'&&mode==='endless'?score:0),...stats})); }catch(e){}
  cloudDirty();                                     // (1.1 F) the iCloud backup follows, a few seconds later
}
function loadStats(){
  try{
    const o=JSON.parse(localStorage.getItem(STATS_STORE)||'{}');
    if(isInt(o.best,0,1e9)) best=o.best;
    for(const k in stats) if(isInt(o[k],0,1e12)) stats[k]=o[k];
    if(!isInt(o.ends,0,1e12)) stats.ends=stats.games;   // (top tier) a save from before the count: every game it played counts as finished, so nothing it knew goes away
    if(!isInt(o.fin,0,1)) stats.fin=finOld(stats,best);
  }catch(e){}
}

// App backgrounded (or about to be killed): keep the run as it stands. iOS can end a hidden web clip at any time.
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') saveRun(); });
addEventListener('pagehide',saveRun);

/* ═══════ hesitation log (plan 3.4) ═══════
   The measurement the dealer is tuned against: for every tray, how long from the tray appearing to the player's first
   pickup, how long from the pickup that led to the first drop to that drop, and whether that first drop cleared.
   Recorded always (a few numbers per tray), shown only with ?dev, in the frame readout: rolling medians of the
   last HES_WINDOW samples, with the sample count. The last HES_KEEP samples persist in `crumble.hes`, so after
   the player has played normally the developer can open ?dev on the player's phone and read them.
   A sample is thrown away when it would not be a real hesitation: the tray came back through restore() (resume
   after a force-quit), or the app was hidden or Settings / Admin were open before the first drop. */
const HES_STORE='crumble.hes', HES_KEEP=60, HES_WINDOW=20;
const hes={log:[],dealtAt:0,firstPick:0,lastPick:0};
function hesLoad(){
  try{ const a=JSON.parse(localStorage.getItem(HES_STORE)||'[]');
    if(Array.isArray(a)) hes.log=a.filter(s=>s&&isNum(s.pick)&&isNum(s.place)).slice(-HES_KEEP); }catch(e){}
}
function hesDealt(){ hes.dealtAt=performance.now(); hes.firstPick=hes.lastPick=0; }   // commitTray: a fresh tray is on screen
function hesVoid(){ hes.dealtAt=0; }                  // this tray's sample is no longer honest
function hesPick(){ if(!hes.dealtAt) return; const t=performance.now(); if(!hes.firstPick) hes.firstPick=t; hes.lastPick=t; }
function hesPlace(cleared){                           // place(): only the tray's first drop makes a sample
  if(!hes.dealtAt||!hes.firstPick){ hes.dealtAt=0; return; }
  const now=performance.now();
  hes.log.push({pick:Math.round(hes.firstPick-hes.dealtAt),place:Math.round(now-hes.lastPick),clr:cleared?1:0,ph:paced()?pace.ph:'adv'});   // (6.1) tagged with the dealer's phase
  if(hes.log.length>HES_KEEP) hes.log.splice(0,hes.log.length-HES_KEEP);
  hes.dealtAt=0;
  try{ localStorage.setItem(HES_STORE,JSON.stringify(hes.log)); }catch(e){}
}
function hesSummary(){                                // {n, total, pick, place, clr} over the last HES_WINDOW samples (medians in ms)
  const w=hes.log.slice(-HES_WINDOW), med=k=>{ const a=w.map(s=>s[k]).sort((x,y)=>x-y); return a.length?a[a.length>>1]:0; };
  return {n:w.length,total:hes.log.length,pick:med('pick'),place:med('place'),clr:w.length?Math.round(100*w.filter(s=>s.clr).length/w.length):0};
}
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') hesVoid(); });
/* ═══ The play recorder (?dev, or CFG.REC_PLAY) ═══
   So the dealer is tuned on real boards, not bots. A ring buffer of the last REC_MAX trays in its own localStorage key,
   one compact record per tray, oldest first ({v:1, e:[...]}):
     {k:'g', g, m:mode, cfg:{DEALER_HOME, HOME_*, DEALER_CURVE, CURVE_*...}}   a game starts (r:1: a run resumed after a reload)
     {k:'t', g, n:trayNo, d:dealer label, p:phase, b:board, s:[shape indices, -1 the star], x:[[slot,row,col,lines,wiped]...]}
     {k:'o', g, n:trayNo, sc:score}                         game over
   b: the board at deal, 16 hex chars, two per row from the top, the left column the high bit. Off, nothing runs and
   nothing is written; a full or missing storage only loses the log, never the game. */
const REC_STORE='crumble.playlog', REC_ON_STORE='crumble.rec', REC_MAX=800;
let recLog=null, recCur=null, recLive=false;
const recOn=()=>CFG.DEV_MODE||CFG.REC_PLAY;
function recLoad(){
  if(recLog) return recLog;
  try{ const o=JSON.parse(localStorage.getItem(REC_STORE)||'null'); if(o&&Array.isArray(o.e)) recLog=o; }catch(e){}
  return recLog||(recLog={v:1,g:0,e:[]});
}
function recSave(){ if(!recLog) return; try{ localStorage.setItem(REC_STORE,JSON.stringify(recLog)); }catch(e){} }
const recHex=g=>g.map(row=>{ let b=0; for(let c=0;c<N;c++) if(row[c]) b|=0x80>>c; return (b|0x100).toString(16).slice(1); }).join('');
function recGame(resumed){                             // start(): a new game (and the knobs it is dealt under)
  if(!recOn()) return;
  const L=recLoad(); L.g++; recLive=true; recCur=null;
  const cfg={}; for(const k in CFG) if(k==='DEALER_HOME'||k==='DEALER_CURVE'||k.startsWith('CURVE_')||k.startsWith('HOME_')&&k!=='HOME_WORLD') cfg[k]=CFG[k];   // the dealers' knobs (HOME_WORLD is the player's sky)
  L.e.push(resumed?{k:'g',g:L.g,m:mode,cfg,r:1}:{k:'g',g:L.g,m:mode,cfg});
}
function recTray(shapes,label){                        // commitTray: the tray as dealt, on the board it was dealt on
  if(!recOn()){ recCur=null; return; }
  if(!recLive) recGame(true);
  const L=recLoad(), ph=typeof curveOn==='function'&&curveOn()?'curve':typeof hdOn==='function'&&hdOn()?hdeal.ph:typeof tideOn==='function'&&tideOn()?tide.st:pace.ph;
  recCur={k:'t',g:L.g,n:trayNo,d:label,p:ph,b:recHex(grid),s:shapes.map(s=>s.star?-1:SHAPES.indexOf(s)),x:[]};
  L.e.push(recCur);
  let n=0; for(const e of L.e) if(e.k==='t') n++;
  while(n>REC_MAX&&L.e.length){ if(L.e.shift().k==='t') n--; }   // the ring: drop the oldest trays (and the markers before them)
  recSave();
}
function recDrop(idx,r,c,lines,swept){ if(recCur) recCur.x.push([idx,r,c,lines,swept?1:0]); }   // place(): each drop of the tray
function recOver(){ if(!recCur&&!recLive) return; if(!recOn()) return; const L=recLoad(); L.e.push({k:'o',g:L.g,n:trayNo,sc:score}); recCur=null; recLive=false; recSave(); }
function recText(){ recSave(); return JSON.stringify(recLoad()); }
function recClear(){ recLog={v:1,g:0,e:[]}; recCur=null; recLive=false; try{ localStorage.removeItem(REC_STORE); }catch(e){} }
try{ if(localStorage.getItem(REC_ON_STORE)==='1') CFG.REC_PLAY=true; }catch(e){}   // the Admin switch sticks without ?dev
