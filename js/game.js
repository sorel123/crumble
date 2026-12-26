// Crumble — Game logic, bonus trays, input.
// Plain script, loaded in order by index.html; shares globals with the other js/ files.
/* ═══════ game logic ═══════ */
const empty=()=>Array.from({length:N},()=>Array(N).fill(null));
function canPlace(s,r,c,g){
  if(r<0||c<0||r+s.rows>N||c+s.cols>N) return false;
  for(const [dr,dc] of s.cells) if(g[r+dr][c+dc]) return false;
  return true;
}
function fitsAnywhere(s,g){
  for(let r=0;r<=N-s.rows;r++) for(let c=0;c<=N-s.cols;c++) if(canPlace(s,r,c,g)) return true;
  return false;
}
function linesFor(g){
  const rows=[],cols=[];
  for(let r=0;r<N;r++) if(g[r].every(v=>v)) rows.push(r);
  for(let c=0;c<N;c++){let f=true;for(let r=0;r<N;r++) if(!g[r][c]){f=false;break;} if(f) cols.push(c);}
  return {rows,cols};
}
function mobility(){
  let n=0; for(const s of SHAPES) if(fitsAnywhere(s,grid)) n++;
  return n/SHAPES.length;
}

// ═══ transformations as achievements (plan 4.5d) ═══
// Four named achievements, one per special. Earning one unlocks its look for good (it joins the Settings looks, see
// LOOKS in ui.js; `discoveredWorlds` is the saved record). Three of them also start a short live transformation
// (sky + tiles, x TRANSFORM_MULT, now 1, for TRANSFORM_PLACEMENTS placements) when nothing else is going on. Gold Vault never
// goes live: the golden hand's own celebration owns that moment. An achievement that cannot go live (a bonus, a golden
// hand or a star in play, a live one already, the cooldown, trays 1-5) still unlocks the look; that rule matters more
// than the sky flip. The card is only drawn over the play (a banner), it never pauses or blocks anything.
const ACHIEVE={rainbow:'Clean sweep', volcano:'Combo ×'+CFG.TRANSFORM_COMBO, starfield:'Star burst', goldvault:'Golden hand'};
let newLook=false;                                // a look was just unlocked and Settings has not been opened since (the gear's dot)
function syncLookDot(){ el('setBtn').classList.toggle('dot',newLook); el('pauseBtn').classList.toggle('dot',newLook); }   // (8.4) Settings lives on the pause card, so the dot shows on pause too
function canGoLive(id){
  return id!=='goldvault' && !bonus && !transform && transformCool<=0 && trayNo>=CFG.SPECIAL_FROM_TRAY
    && !golden && !tray.some(t=>t&&t.s.star) && (id==='starfield'||trayNo>specialEnd+1);   // a star's own clear is its parent: it may follow it
}
// (round 6) the carrying combo: Endless and Daily only (Adventure goals and Challenge scores keep the 1.0 combo)
let comboMiss=0;
const comboCarries=()=>CFG.COMBO_CARRY&&paced()&&mode!=='challenge'&&!guide;
/* (quiet) A quiet opening: the review found everything fired in the first minute (combo fire, Volcano, the x2 meter, a
   charged crumb, all by drop 15). In Endless, until the run reaches the second sky stop (skyStop() >= 1, Day), three loud
   systems wait: transformations are not earned, a streak does not charge the crumb (he is still a toy), and the bonus meter
   neither fills nor shows. Read from the score and the jumps only, so nothing is saved and a resume is right by itself.
   Not in Daily, Challenge, Adventure, the Lab or the guided first game (ck.off marks that whole run, cookie.js). */
const quietNow=()=>!!CFG.QUIET_START&&mode==='endless'&&!guide&&!ck.off&&skyStop()<1;
let quietHid=false, quietIn=0;                      // the meter is hidden by the quiet opening; when it slides in (ms, fxBusy)
// (top tier) introductions by finished Endless games (CFG.INTRO_*); other modes are not gated
const introAt=n=>mode!=='endless'||!CFG.INTRO_BY_GAMES||!!window.__introAll||(stats.ends|0)>=n;   // __introAll: the test harness, set before any script runs
let evtClear=0;                                     // (top tier) board events this drop has started: a live transform, an Avalanche, a cannon charge
function triggerTransform(id){
  if(!special('transform') || !ACHIEVE[id] || guide || quietNow()) return;   // (1.1 D) specials stay off in the guided first game; (quiet) and in the quiet opening
  const first=!discoveredWorlds.has(id), live=canGoLive(id), name=TRANSFORMS[id].name;
  if(first){
    discoveredWorlds.add(id); newLook=true; syncLookDot(); saveSkinSave(); renderWorlds();
    if(el('lookGrid').children.length) renderLooks();
  }
  if(live){
    evtClear++;
    transform={id,remaining:CFG.TRANSFORM_PLACEMENTS};
    startFlip(id,TRANSFORMS[id].skin);
    Sfx.transformShift(); renderPips();
  }
  if(!CFG.FX_TRANSFORM_MOMENT) return;
  if(first){ pushBanner(name.toUpperCase(),'NEW LOOK UNLOCKED','#FFE9A8'); Sfx.achieve(Object.keys(ACHIEVE).indexOf(id)); }
  else if(live){ pushBanner(name.toUpperCase(),(CFG.TRANSFORM_MULT!==1?'×'+CFG.TRANSFORM_MULT+' · ':'')+CFG.TRANSFORM_PLACEMENTS+' MOVES','#FFE9A8',1.6); }   // (voice) at x1 no multiplier is named
}
function endTransform(){
  transform=null;
  transformCool=CFG.TRANSFORM_COOLDOWN; specialEnd=Math.max(specialEnd,trayNo);   // the next tray carries no special
  startFlip(homeSky(),CFG.STYLE); journeyHandBack();
  renderPips();
}
/* ═══════ the specials (plan 4.5) ═══════
   One switch each in CFG.SPECIALS. Rules shared by all of them: never in trays 1-5, at most one live at a time,
   and never two in a row (the tray right after one ends carries none). specialOk() is that gate. */
const special=name=>!!(CFG.SPECIALS&&CFG.SPECIALS[name])&&mode!=='lab'&&!(mode==='challenge'&&(name==='golden'||name==='transform'));   // (E1) a Challenge's deal is frozen: no golden hands or transformations; (Lab) a puzzle has no specials
const specialLive=()=>!!(bonus||transform||golden||tray.some(t=>t&&t.s.star));
const specialOk=()=>trayNo>=CFG.SPECIAL_FROM_TRAY && !specialLive() && trayNo>specialEnd+1;

/* ═══════ Bonus trays (plan 6.2, replaces the old bonus round) ═══════
   Clears fill a small meter (the chip under the board): each clear adds its lines, plus a little for a combo. When it is
   full, the next BONUS_TRAYS trays pay x BONUS_MULT, automatically: the sky shifts to violet, the board's rim pulses,
   a banner says "BONUS x2 · NEXT 3 TRAYS" and the chip counts the trays down. Nothing to tap and nothing to lose: dealing
   is the ordinary dealing and the player's board and tiles are untouched. When the last tray is played a small "+N bonus" tag
   shows how much the doubling added. The meter holds while a bonus runs (it does not stack) and waits, full, if another
   special is live at the deal. Golden hand (x3) stays the only other multiplier a tray can carry. */
let bonusMeter=0, specialEnd=-99, bonusTag=null;   // meter (saved); tray a special last ended in; {txt} the "+N bonus" tag after a bonus
let bonusTagT=0;
function chargeBonus(lines,comboNow){               // place(): a clear of `lines` lines at combo `comboNow`
  if(!special('bonus')||bonus||trayNo<CFG.SPECIAL_FROM_TRAY||bonusMeter>=CFG.BONUS_METER||quietNow()) return;   // (quiet) nothing fills it before Day
  bonusMeter=Math.min(CFG.BONUS_METER,bonusMeter+lines+Math.min(Math.max(comboNow-1,0),CFG.BONUS_COMBO_MAX));
  const c=el('bonusChip'); c.classList.remove('bump','arrive'); void c.offsetWidth; c.classList.add('bump');
  if(bonusMeter>=CFG.BONUS_METER) Sfx.bonusReady();   // the one chime; after that it only glows
  syncBonusChip();
}
function syncBonusChip(){
  const c=el('bonusChip'), q=quietNow(), on=special('bonus')&&!q||!!bonus||!!bonusTag;
  if(c.hidden&&on&&quietHid&&state==='play'){       // (quiet) Day: the meter slides in (reduced motion: it is just there)
    c.classList.remove('arrive','bump'); void c.offsetWidth; c.classList.add('arrive');
    quietIn=reduce?0:performance.now()+700;
  }
  quietHid=q&&special('bonus');
  c.hidden=!on;
  const full=!bonus&&bonusMeter>=CFG.BONUS_METER;
  const f=bonus?1:clamp(bonusMeter/CFG.BONUS_METER,0,1);
  c.style.setProperty('--f',f.toFixed(3));
  c.classList.toggle('live',!!bonus); c.classList.toggle('full',full); c.classList.toggle('tag',!bonus&&!!bonusTag);
  const x='×'+CFG.BONUS_MULT;
  const txt=bonus?x+' · '+bonus.left+(bonus.left===1?' tray left':' trays left'):bonusTag?bonusTag.txt:full?x+' bonus next':x+' bonus';
  if(c.dataset.txt!==txt){ c.dataset.txt=txt; c.querySelector('.txt').textContent=txt; }
  c.setAttribute('aria-label',bonus?'Bonus: '+bonus.left+' trays left at '+x:full?'Bonus is ready, it starts with the next tray':'Bonus meter: clear lines to earn '+x+' for '+CFG.BONUS_TRAYS+' trays');
}
// deal time (solver.js, dealSteps): a full meter starts the bonus with the new tray, unless another special is live
function bonusDue(){ return special('bonus')&&!bonus&&bonusMeter>=CFG.BONUS_METER&&specialOk(); }
function startBonus(){
  if(bonus) return;
  bonusMeter=0; bonusTag=null; clearTimeout(bonusTagT);
  bonus={left:CFG.BONUS_TRAYS,extra:0};
  stats.bonuses++;
  startSky('bonus');
  pushBanner('BONUS ×'+CFG.BONUS_MULT,'NEXT '+CFG.BONUS_TRAYS+' TRAYS','#E6D8FF');
  glowT=1.5; glowH=275;
  Sfx.bonusStart();
  syncBonusChip();
}
function endBonus(){                                // place(): the last bonus tray was just emptied
  const b=bonus; bonus=null; specialEnd=trayNo;
  startSky(homeSky()); journeyHandBack();
  Sfx.bonusEnd();
  if(b.extra>0){
    bonusTag={txt:'+'+b.extra.toLocaleString()+' bonus'};
    clearTimeout(bonusTagT); bonusTagT=setTimeout(()=>{ bonusTag=null; syncBonusChip(); },3000);
  }
  syncBonusChip();
}
// the rim of the board pulses while a bonus runs (drawn in the board layer, behind the gems: it only ever strokes the frame)
function drawBonusRim(now){
  const p=reduce?0.6:0.5+0.5*Math.sin(now*(bonus.left===1?0.007:0.004));
  roundPath(ctx,bx-9,by-9,B+18,B+18,20);
  ctx.strokeStyle=`rgba(176,120,255,${0.22+0.3*p})`; ctx.lineWidth=10+8*p; ctx.stroke();
  ctx.strokeStyle=`rgba(255,240,255,${0.45+0.4*p})`; ctx.lineWidth=2.5; ctx.stroke();
}
function renderPips(){
  const box=el('transformPips'), n=CFG.TRANSFORM_PLACEMENTS;
  if(!transform){ box.hidden=true; return; }
  box.hidden=false;
  if(box.dataset.n!==String(n)){                    // n pips, then the multiplier label
    box.innerHTML=''; box.dataset.n=n;
    for(let i=0;i<n;i++) box.append(document.createElement('div'));
    const m=document.createElement('span'); m.className='mult'; box.append(m);
  }
  const kids=[...box.children];
  for(let i=0;i<n;i++) kids[i].className='pip'+(i<transform.remaining?' on':'');
  kids[n].textContent=CFG.TRANSFORM_MULT!==1?'×'+CFG.TRANSFORM_MULT:'';   // (voice) at x1 the pips only count the moves
}
/* the golden hand's payoff (4.5c): the biggest celebration in the game. A gold wash behind the board and glow on the
   screen edges, sparkles on the empty cells and a rain in the margins above and below the board (never across a gem),
   a long shake, a layered sting. All cosmetic, so the next tray is dealt as usual (about 1.5 s). */
function goldenCelebrate(full,mult,extra){
  pushBanner(full?'GOLDEN HAND COMPLETE':'GOLDEN ×'+(+mult.toFixed(1)),(full?'×'+(+mult.toFixed(1))+'  ':'')+'+'+extra);
  const fx=CFG.FX_GOLDEN_FANFARE;
  if(full){
    triggerTransform('goldvault');                      // unlocks the Gold Vault look; it never flips the sky (this moment is its own)
    if(fx) goldenCele={t:0,full:true};
    for(let k=0;k<5;k++) waves.push({x:W/2,y:by+B/2,t:-k*0.14});
    shake=Math.max(shake,18*CFG.SHAKE); glowT=2.2;
    Sfx.goldenWin();
    if(fx&&!reduce){
      goldenSparkle(18);
      for(let k=Math.min(70,fxRoom());k>0;k--){
        const top=k%2===0;
        goldRain.push({x:W*(0.03+0.94*Math.random()),y:top?-6-Math.random()*by*0.4:by+B+6,lim:top?by-6:H+8,vy:2.2+Math.random()*3.2,r:cell*(0.1+Math.random()*0.16),t:-Math.random()*45,a:0.7+Math.random()*0.3});
      }
    }
  } else {                                             // partial credit: a smaller version
    if(fx) goldenCele={t:0,full:false};
    for(let k=0;k<2;k++) waves.push({x:W/2,y:by+B/2,t:-k*0.14});
    if(fx&&!reduce) goldenSparkle(6);
    glowT=1.3; Sfx.goldenIn();
  }
  glowH=GEMS[GOLD].h;
}
function goldenSparkle(n){                             // twinkles only on empty cells, so nothing ever sits over a gem
  const free=[]; for(let r=0;r<N;r++) for(let c=0;c<N;c++) if(!grid[r][c]) free.push([r,c]);
  for(let k=0;k<n&&free.length;k++){ const [r,c]=free.splice((Math.random()*free.length)|0,1)[0];
    sparkles.push({x:bx+(c+.2+Math.random()*.6)*cell,y:by+(r+.2+Math.random()*.6)*cell,t:Math.random()*0.5}); }
}
/* The clean sweep's payoff and NEW BEST, shared by place() and the cannonball (crumbtoy.js toyFireEnd), so a board the
   crumb empties, or a best it passes, gets the same moment as a drop's. `quiet`: the cannonball's own sounds (toyPlay; a sound
   outside place() still must not roll Math.random for the dealer, see crumbtoy.js). */
const boardEmpty=()=>grid.every(row=>row.every(v=>!v));
function sweepPayoff(cleared,lead,quiet){            // returns the bonus; the caller adds it to the points and counts the sweep
  const bonus=CFG.SWEEP_BONUS+cleared*CFG.SWEEP_PER_GEM;
  trayHadSweep=true;
  ambientBurst=1.8;
  if(CFG.FX_SWEEP_FX){ sweepFxT=1; spawnConfetti(); }
  for(const sh of shatters) if(sh.t<=0) sh.tier=4;   // (7.5) the sweep's gems all crumble at the biggest size
  pushBanner('CLEAN SWEEP',mode==='lab'?'':'+'+bonus);   // the achievement first, then the world it earns ((Lab) a puzzle has no points)
  journeySweep();                              // (7.5b) the sky jumps a stage (before a Rainbow may take it over)
  triggerTransform('rainbow');
  for(let k=0;k<4;k++) waves.push({x:W/2,y:by+B/2,t:-k*0.18});
  shake=16*CFG.SHAKE; glowT=1.6;
  if(quiet) toySweepSnd(); else Sfx.sweep();
  tension=0;
  if(CFG.FX_SWEEP_SHOW&&!reduce){              // (B) the show; the new sky and look wait for its end
    for(const p of slams) lead=Math.max(lead,48-p.t);   // never under a COMBO slam still up (a quicker Avalanche can land before it is gone)
    const hold=lead+CFG.SWEEP_SHOW_LEN;
    sweepShow={t:-lead,n:jJumps};          // jJumps: this run's sweeps (draw.js)
    if(jPend) jPend.t=Math.max(jPend.t,hold);
    if(flip&&flip.t<=1) flip.t=-hold;
  }
  return bonus;
}
function bestCheck(quiet){                           // after the points are added: the run just became the player's best, celebrate it now, not at game over
  if(bestBeaten || mode!=='endless' || !(best>0) || score<=best) return;
  bestBeaten=true;
  pushBanner('NEW BEST!','',"#8FF7FF");
  if(!reduce){ spawnConfetti(); for(let k=0;k<3;k++) waves.push({x:W/2,y:by+B/2,t:-k*0.15}); }
  glowT=Math.max(glowT,1.4); if(quiet) toyFanfare(); else Sfx.fanfare();
  if(CFG.FX_CHASE && chaseBest>=CFG.CHASE_SKY_MIN) journeySweep();   // (7.5e) beating the player's best takes the sky a stage further, with the bright wipe
}
function place(idx,r,c){
  if(mode==='lab') labBefore(idx,r,c);             // (Lab) the board before this drop, for Undo (lab.js)
  // countdown first, on whatever was already active — a fresh trigger below overrides this placement's result
  if(transform){ transform.remaining--; if(transform.remaining<=0) endTransform(); }
  const t=tray[idx],s=t.s;
  const gridBefore=packGrid(grid), roomBefore=paced()?roomOf(gridBefore):1;   // (6.3) how cramped the board was before this drop, for the narrow escape
  const bump=CFG.FX_LAND_BUMP&&!reduce;
  if(!s.star) s.cells.forEach(([dr,dc])=>{ grid[r+dr][c+dc]={gi:t.gi,t:1,f:1,l:bump?1:0}; });   // f = a brief glint, l = the landing thump; a star leaves no gem
  if(bump){                                        // the thump: a ring spreads out from under the piece, dust kicks out sideways
    const px=bx+c*cell, py=by+r*cell, pw=s.cols*cell, ph=s.rows*cell;
    rings.push({x:px,y:py,w:pw,h:ph,t:0});
    for(let k=Math.min(3,fxRoom())-1;k>=0;k--){
      const left=k%2===0, yy=py+ph-cell*0.15-Math.random()*ph*0.5;
      dust.push({x:left?px+cell*0.1:px+pw-cell*0.1,y:yy,vx:(left?-1:1)*(1.2+Math.random()*2),vy:-(0.4+Math.random()*1.2),r:cell*(0.05+Math.random()*0.05),life:1});
    }
  }
  tray[idx]=null;
  if(!s.star) Sfx.place(s.n);
  let starGems=0, starMs=0;                        // the star (4.5b): gems its cross takes, and its own timing
  if(s.star){ starGems=starAt(r,c); specialEnd=trayNo; stats.starSeen=1; starMs=CFG.FX_STAR_BURST&&!reduce?CFG.STAR_CHARGE:0; }

  let rows,cols;
  if(s.star){                                     // its whole row and column, full or not (each counts if it held a gem)
    rows=grid[r].some(v=>v)?[r]:[];
    cols=grid.some(row=>row[c])?[c]:[];
  } else ({rows,cols}=linesFor(grid));
  const total=rows.length+cols.length;
  evtClear=0;                                        // (top tier) board events started by this drop (CFG.ONE_EVENT)
  let gained=s.n*SCORE_SCALE, swept=false, avaLines=0, colourGone=false, avaHit=false;   // (dares) a colour wiped out, an avalanche fell
  hesPlace(total>0);                               // the hesitation log (save.js): the tray's first drop, timed

  if(s.star){
    starBeams.push({r,c,t:-starMs*0.06});               // the beams fire after the charge (b.t runs 0.06 per frame)
    waves.push({x:bx+(c+.5)*cell,y:by+(r+.5)*cell,t:-starMs*0.026});
    for(let k=0;!reduce&&k<10;k++){
      const along=Math.random()*B, onRow=k%2===0;
      sparkles.push({x:onRow?bx+along:bx+(c+.5)*cell,y:onRow?by+(r+.5)*cell:by+along,t:Math.random()*0.5});
    }
    if(starGems>0) Sfx.star(starGems);
  }

  if(total>0){
    ambientBurst=1;
    const single=total===1&&!s.star;                  // (6.3) the everyday clear is crisp and quiet; 2+ lines, a star or a sweep are bigger
    const wasTight=roomBefore<CFG.ROOM_EDGE;   // (6.3) for the narrow escape, judged on the board after this clear
    const loud=combo+1>=CFG.BIG_COMBO;                // combo is bumped just below; this clear's own number
    if(CFG.FX_PUNCH_ZOOM && !reduce && loud && total>=2) punchT=1;
    hitWait=reduce?0:s.star?starMs:CFG.CLEAR_BLINK;                 // shake + punch hold until the blink turns into the pop
    
    combo++; comboMiss=0; trayCombo=Math.max(trayCombo,combo);
    fireCombo();                                   // (7.5d) the streak catches fire from BIG_COMBO
    chargeBonus(total,combo);                      // every clear fills the bonus meter
    if(special('star') && combo>=CFG.STAR_COMBO) starForced=true;
    if(combo>=CFG.TRANSFORM_COMBO) triggerTransform('volcano');
    if(s.star && starGems>=CFG.TRANSFORM_STAR_GEMS) triggerTransform('starfield');
    gained+=Math.round(CFG.LINE_POINTS*total*total*(1+(combo-1)*CFG.COMBO_STEP));
    if(s.star) gained=s.n*SCORE_SCALE+Math.max(gained-s.n*SCORE_SCALE,Math.round(CFG.STAR_PER_GEM*starGems*(1+(combo-1)*CFG.COMBO_STEP)));   // a star pays per gem
    if(s.star&&starGems>0) pushBanner('STAR BURST',starGems+(starGems===1?' gem':' gems'),'#E6D8FF');
    if(!s.star){                                   // a star gets its own cross-shaped burst instead
      const st=-(reduce?0:CFG.CLEAR_BLINK)*0.16;        // sweeps start with the pop, not the blink
      rows.forEach(r2=>sweeps.push({horiz:true,idx:r2,t:st}));
      cols.forEach(c2=>sweeps.push({horiz:false,idx:c2,t:st}));
    }

    const cr=r+s.rows/2, cc0=c+s.cols/2;         // where the piece landed: the clear radiates out from here
    const colorsBefore=new Set();                 // for COLOR GONE: which colours the board held, piece included
    for(let rr=0;rr<N;rr++) for(let cc=0;cc<N;cc++) if(grid[rr][cc]) colorsBefore.add(grid[rr][cc].gi);
    const marked=new Map();                       // value: true = part of a row (collapses vertically), false = column only
    rows.forEach(r2=>{for(let i=0;i<N;i++) marked.set(r2+','+i,true);});
    cols.forEach(c2=>{for(let i=0;i<N;i++) if(!marked.has(i+','+c2)) marked.set(i+','+c2,false);});
    let lastGi=t.gi, cleared=0, maxDelay=0; const cellsGone=[];
    marked.forEach((horiz,key)=>{
      const [rr,cc]=key.split(',').map(Number);
      const g=grid[rr][cc]; if(!g||g.cr) return;     // (Lab) a rescue crumb fills its line but is never cleared (rescue.js)
      lastGi=g.gi; cleared++;
      // optional blink, then the collapse ripples outward from the placed piece
      const d=Math.hypot(rr+0.5-cr,cc+0.5-cc0);
      const crumbleWave=CFG.CLEAR_STYLE==='crumble'&&!reduce;   // (7.5) a crumbling line breaks as a wave along itself, out from the piece
      const delay=s.star?starMs+d*(reduce?0:CFG.STAR_STAGGER)
        :crumbleWave?CFG.CLEAR_BLINK+Math.abs(horiz?cc+0.5-cc0:rr+0.5-cr)*CFG.CRUMBLE_STAGGER
        :(reduce?0:CFG.CLEAR_BLINK)+d*CFG.CLEAR_STAGGER;   // a star's cross lights up from the star outward after its charge
      maxDelay=Math.max(maxDelay,delay);
      cellsGone.push([rr,cc,delay]);
      shatters.push({r:rr,c:cc,gi:CFG.FX_PIECE_COLOR_CLEAR&&!s.star?t.gi:g.gi,horiz,star:!!s.star,big:!single,tier:single?1:loud?3:2,t:-delay,t0:-delay,ox:bx+cc0*cell,oy:by+cr*cell});
      if(CFG.FX_SCORE_ORBS && loud && !reduce) orbs.push({x:bx+(cc+.5)*cell,y:by+(rr+.5)*cell,gi:g.gi,t:-(delay+5)/60,
        dir:Math.atan2(rr+0.5-cr,cc+0.5-cc0),trail:[]});
      grid[rr][cc]=null;
    });
    if(CFG.FX_SCORE_ORBS && loud && !reduce) scoreHold=Math.max(scoreHold,performance.now()+(maxDelay+5)/60*1000+ORB_MS*0.8);
    // (A) one voice at a time: the headline (praise word and/or COMBO n) has the board to itself, then COLOR GONE, then any banner
    const oneV=CFG.FX_ONE_VOICE, slammedNow=CFG.FX_COMBO_SLAM&&loud;
    const praiseFirst=!oneV||!slammedNow||praiseTier(total,0)>=2;   // with a COMBO slam the word stays only for a 3+ line clear, and goes first
    const wordFirst=praiseFirst&&CFG.PRAISE_WORDS;     // (voice) with the words off nothing waits for one: the slam comes at once and the headline is shorter
    const slamAt=reduce?0:(oneV&&slammedNow&&wordFirst?Math.max(maxDelay+7,32):maxDelay+7);
    let vEnd=slammedNow?slamAt+42:(CFG.PRAISE_WORDS&&praiseTier(total,combo)?30:16);   // frames from now until the headline starts to fade
    if(oneV) bands.length=0;                          // a new clear's words replace any still waiting
    // COLOR GONE — a clear that wipes the last of a colour off the board
    const colorsAfter=new Set();
    for(let rr=0;rr<N;rr++) for(let cc=0;cc<N;cc++) if(grid[rr][cc]) colorsAfter.add(grid[rr][cc].gi);
    const gone=[...colorsBefore].filter(gi=>!colorsAfter.has(gi));
    colourGone=gone.length>0&&colorsAfter.size>0;
    let colorBonus=0;
    if(loud && gone.length && colorsAfter.size>0 && CFG.COLOR_GONE_BONUS>0 && mode!=='lab'){   // (Lab) no points, so no COLOR GONE bonus
      colorBonus=Math.round(CFG.COLOR_GONE_BONUS*gone.length*(1+(combo-1)*0.25));
      gained+=colorBonus;
      bands.push({t:-(oneV?vEnd:maxDelay+8),   // (top tier) Reduce Motion keeps the one-voice order: less motion, never two words on top of each other
                 txt:gone.length>1?gone.length+' COLORS GONE!':'COLOR GONE!',sub:'+'+colorBonus,
        hues:gone.map(gi=>GEMS[gi].h)});
      if(oneV) vEnd+=66;
      if(!reduce) for(let k=0;k<gone.length+1;k++) spawnFirework(bx+B*(0.2+0.6*Math.random()),by+B*(0.15+0.4*Math.random()),null,maxDelay+10+k*5);
    }
    // the point value on every cleared cell, rippling out with the collapse
    if(CFG.FX_CELL_TAGS && !reduce && cleared && !single && mode!=='lab'){   // a single line gets just the one score label
      const per=Math.max(1,Math.round((gained-s.n*SCORE_SCALE-colorBonus)/cleared));
      cellsGone.forEach(([rr,cc,delay])=>tags.push({x:bx+(cc+.5)*cell,y:by+(rr+.5)*cell,txt:String(per),t:-(delay+4)}));
    }
    // the headline: COMBO n slams in under the board centre, with fireworks; bigger streak = bigger word
    if(CFG.FX_COMBO_SLAM && loud){
      slams.length=0;
      slams.push({t:-slamAt,txt:'COMBO '+combo,n:combo});
      if(!reduce) for(let k=0;k<Math.min(5,1+combo);k++) spawnFirework(bx+B*(0.15+0.7*Math.random()),by+B*(0.1+0.5*Math.random()),null,slamAt+k*4);
      if(combo>=3) borderFlash={t:-slamAt,col:combo>=5?'255,123,213':'255,212,92'};
    } else if(!reduce && loud) spawnFirework(bx+cc0*cell,by+Math.min(cr,N-1.5)*cell,null,maxDelay+6);   // even a single clear gets a burst

    if(!single) waves.push({x:bx+cc0*cell,y:by+cr*cell,t:-(reduce?0:CFG.CLEAR_BLINK)*0.07});
    glowT=single?0.5:1; glowH=GEMS[lastGi].h;
    if(!s.star){                                   // each cleared line flares in the colour it was cleared with
      const k=Math.min(1.7,0.8+0.3*total);
      const ft=-(reduce?0:CFG.CLEAR_BLINK)*0.075;
      if(!single){ rows.forEach(r2=>lineFlashes.push({horiz:true,idx:r2,t:ft,hue:glowH,k}));
      cols.forEach(c2=>lineFlashes.push({horiz:false,idx:c2,t:ft,hue:glowH,k})); }
    }
    shake=single?0:Math.min(11,3.5+total*1.8)*CFG.SHAKE;
    if(s.star){ shake=Math.max(shake,12*CFG.SHAKE); if(!reduce) borderFlash={t:-starMs,col:'235,225,255'}; }
    const beat=(s.star?starMs:reduce?0:CFG.CLEAR_BLINK)/60+.02;                        // lands as the blink turns into the pop
    if(combo>1) Sfx.combo(combo,total,beat); else Sfx.clear(total,beat);
    // the points number sits high on the board's right side, clear of the COMBO slam and the COLOR GONE band
    const slammed=CFG.FX_COMBO_SLAM&&loud;
    const corner=slammed||(oneV&&!single);            // (A) a big clear's points sit in the corner, out of the headline's way
    const popY=corner?by+cell*1.2:by+cr*cell, popX=corner?bx+B-cell*1.6:bx+cc0*cell;
    if(mode!=='lab') pops.push({x:popX,y:popY,t:-(reduce?0:CFG.CLEAR_BLINK)*0.026,txt:'+'+(gained-s.n*SCORE_SCALE),
               sub:slammed?'':combo>1?'COMBO ×'+combo:(total>1?total+' LINES':''),combo,lines:total});

    const aDir=s.star?'down':avaDir();             // (lean) which way it would fall, read once, now: the fall keeps it
    if(!s.star&&!(CFG.ONE_EVENT&&evtClear)&&avaDue(combo,aDir)){   // (top tier) not on a drop that already started a new look
      evtClear++;               // (Avalanche) the streak brings the board down: gems fall, lines that fill clear, and again
      const combo0=combo, a=avalanche(maxDelay+CFG.AVA_LEAD,lastGi,aDir);
      gained+=a.gained; cleared+=a.cleared; avaLines=a.lines; avaHit=true; maxDelay=Math.max(maxDelay,a.end);
      // each chain clear counts like an ordinary clear: it fills the bonus meter, a combo it reaches can earn Volcano and the star
      for(const [n,cmb] of a.steps) chargeBonus(n,cmb);
      if(a.steps.length){
        if(special('star') && combo>=CFG.STAR_COMBO) starForced=true;
        if(combo0<CFG.TRANSFORM_COMBO && combo>=CFG.TRANSFORM_COMBO && !CFG.ONE_EVENT) triggerTransform('volcano');   // (top tier) with one event per drop, the next clear of the streak earns it   // (the clear itself already tried, at its own combo)
      }
      // COLOR GONE for a colour the fall wiped out (the clear's own was paid above). Its words queue right behind the
      // AVALANCHE! banner, so one headline shows at a time and none of it is drawn over the chain's falling gems
      const left=new Set(); for(let rr=0;rr<N;rr++) for(let cc=0;cc<N;cc++) if(grid[rr][cc]) left.add(grid[rr][cc].gi);
      const goneA=[...colorsAfter].filter(gi=>!left.has(gi));
      if(combo>=CFG.BIG_COMBO && goneA.length && left.size>0 && CFG.COLOR_GONE_BONUS>0){
        const cb=Math.round(CFG.COLOR_GONE_BONUS*goneA.length*(1+(combo-1)*0.25));
        gained+=cb; colourGone=true;
        banners.splice(Math.max(0,banners.indexOf(a.banner))+1,0,{t:0,txt:goneA.length>1?goneA.length+' COLORS GONE!':'COLOR GONE!',sub:'+'+cb,col:`hsl(${GEMS[goneA[0]].h} 95% 72%)`,k:1.2});
      }
    }
    let lone=0;                                    // (lonely) gems left alone crumble, after the clear and any chain (avalanche.js)
    if(lonelyOn()&&(lone=lonelyCrumble(maxDelay+CFG.LONELY_LAG))){ gained+=lone*CFG.LONELY_POINTS; cleared+=lone; maxDelay+=CFG.LONELY_LAG; }
    // clean sweep — board completely emptied
    if(boardEmpty()){
      gained+=sweepPayoff(cleared,maxDelay+6);
      swept=true; if(lone) lonely.swept++;
    }
    const escaped=wasTight&&!swept&&roomOf(packGrid(grid))>=CFG.ROOM_EDGE;   // (6.3) out of the edge or a recovery
    if(CFG.FX_NARROW_ESCAPE&&escaped){   // (6.3) a narrow escape: out of the edge or a recovery. Its own short flourish: a gold rim, two soft rings, one word
      stats.escapes=(stats.escapes|0)+1;
      if(!reduce){ borderFlash={t:-(maxDelay+4),col:'143,247,255'}; for(let k=0;k<2;k++) waves.push({x:bx+B/2,y:by+B/2,t:-(maxDelay+4)/14-k*0.2}); }
      pushBanner('PHEW!','that was close',"#8FF7FF",1.3);
      Sfx.phew(total,beat,combo);                      // (6.5) the clear's own sound plus one stronger accent; it outranks the plain clear raised above
    }
    if(!swept&&!(s.star&&starGems>0)&&praiseFirst) praise(total,combo);   // a star has its own STAR BURST banner
    if(oneV) bannerWait=Math.max(bannerWait,(swept&&!slammedNow)?0:vEnd);   // (top tier) with Reduce Motion too   // (A) PHEW, CLEAN SWEEP, a new look... wait their turn
    if(CFG.FX_HERO_STAMP&&!reduce&&!s.star&&(swept||escaped||total>=3||(loud&&total>=2)))   // (C) the piece that made the moment gets a crumb on each gem
      s.cells.forEach(([dr,dc],k)=>stamps.push({x:bx+(c+dc+.5)*cell,y:by+(r+dr+.5)*cell,t:-k*1.5}));
    mascotClear(total,combo,swept,escaped);          // (7.5f) the crumb reacts, sized like the clear
    if(!paced()) tension=Math.max(0,tension-CFG.TENSION_DOWN);
  } else if(comboCarries()&&combo>0&&++comboMiss<CFG.COMBO_GRACE){
    // (round 6) the study's streak: the combo carries over drops that clear nothing, as long as the player clears again within COMBO_GRACE drops
    if(fireSputter()) toyLastLife();               // (stakes) its last life: a tick (draw.js), and the crumb glances at the board (crumbtoy.js)
  } else {
    if(combo>=CFG.BIG_COMBO){ fireSnuff(); mascotAct('flat'); }   // (7.5d) the streak is over: the flames go out in a puff; (7.5f) the crumb gives it a flat stare
    if(combo>0) toyDeflate();                       // (stakes) a charged crumb that grew on this streak loses the growth
    combo=0; comboMiss=0;
    if(!paced()) tension=Math.min(1,tension+CFG.TENSION_UP);
  }

  if(paced()) waveAfterDrop(gridBefore,total,countFlat(packGrid(grid)),combo,roomBefore<CFG.ROOM_EDGE);   // (7.3) setups and closer triggers
  if(paced()) tension+=(1-roomOf(packGrid(grid))-tension)*0.5;   // (6.1) a display value now (the border glow): how cramped the board is, eased
  else tension=Math.min(1,tension+(1-mobility())*CFG.TENSION_DRIFT);

  if(golden){
    const planned=golden.plan?golden.plan.ids:[], hitPlan=[...rows,...cols.map(c2=>8+c2)].some(id=>planned.includes(id));
    golden.got.lines+=total; if(swept) golden.got.sweep=true;
    golden.pts+=gained;
    if(tray.every(v=>!v)){
      const {hit:full,mult}=goldenResult(golden);
      if(mult>1){                                      // any clear pays at least the partial multiplier
        const extra=Math.round(golden.pts*(mult-1));
        gained+=extra;
        goldenCelebrate(full,mult,extra);
      }
      specialEnd=trayNo; golden=null;                  // a miss costs nothing; the hand just ends (and the next tray carries no special)
    } else {
      goldenReplan();                                  // the glow always names lines that can still be completed with the pieces left
      if(total>0&&CFG.FX_GOLDEN_FANFARE){              // a step toward it: the cleared lines flare gold and a note rises
        const ft=-(reduce?0:CFG.CLEAR_BLINK)*0.075;
        rows.forEach(r2=>lineFlashes.push({horiz:true,idx:r2,t:ft,hue:47,k:1.4}));
        cols.forEach(c2=>lineFlashes.push({horiz:false,idx:c2,t:ft,hue:47,k:1.4}));
        if(hitPlan) Sfx.goldenStep(Math.min(golden.got.lines,6));
      }
    }
  }
  if(transform) gained=Math.round(gained*CFG.TRANSFORM_MULT);
  if(bonus){ const g1=gained; gained=Math.round(gained*CFG.BONUS_MULT); bonus.extra+=gained-g1; }   // (the doubling's share is what the end tag reports)
  if(mode==='lab') gained=0;                         // (Lab) a puzzle keeps no score
  updateDbg(); renderPips();

  score+=gained;                                     // the HUD counts up to it (frame)
  bestCheck();
  if(tray.every(v=>!v) && !dealing && mode!=='lab'){   // (Lab) three pieces and no more: nothing is dealt
    if(bonus){ bonus.left--; if(bonus.left<=0) endBonus(); else syncBonusChip(); }   // one bonus tray played
    goldenNext = goldenNext || special('golden') && goldenCool<=0 && !transform && !bonus      // a live transformation already is the moment
      && (trayHadSweep || trayCombo>=CFG.GOLDEN_COMBO || (mode==='daily'?seeded(dailySeed(trayNo+'-gold'),rnd):rnd())<CFG.GOLDEN_CHANCE);   // (8.2) a queued one waits for the special gate, it is not rerolled away
    // (Daily) the roll has its own stream per tray: the tray's stream is not live on tray 1 or after a resume, and a praise burst takes a varying number of rolls
    trayHadSweep=false; trayCombo=0;
    dealLater();
  }
  recDrop(idx,r,c,total,swept);                      // the play recorder (save.js; nothing when off)
  tlRecord();                                        // (7.5g) the board as this drop left it, for the game-over timelapse
  if(mode!=='lab'){ stats.placed++; stats.lines+=total+avaLines; stats.bestCombo=Math.max(stats.bestCombo,combo); if(swept) stats.sweeps++; rc.c=Math.max(rc.c,combo); if(swept) rc.p++; }   // (Lab) puzzles count in no stats
  payDrop(total+avaLines,rows,cols);                 // (pay) the same lines go into the oven (pay.js); a cookie they bake comes out of this clear
  playedToday(); checkGoals();                       // (4.2) the day counts, a reached goal gets its banner
  goalStep(total,swept);                             // (4.1) an Adventure level's goal; a win ends the level
  guideDrop(total,swept);                            // (1.1 D) the guided first game counts its lesson
  dareDrop(rows.length,cols.length,total+avaLines,swept,colourGone,avaHit,!!s.star);   // (dares) Crumb's dare checks this drop (dares.js)
  cookieCheck();                                     // (cookie) a cookie whose gem this drop cleared is eaten (cookie.js)
  if(!dealing){ checkStuck(); saveRun(); }            // otherwise checked and saved once the new tray is dealt
}
const anyFits=()=>tray.some(v=>v&&fitsAnywhere(v.s,grid));
// Stuck (plan 7.1): no tray piece fits. The pieces dim and "No moves" shows while the last drop lands; after 700 ms
// the run ends (the timer re-checks, so a piece that fits by then keeps it going). The game-over card has the one rescue.
function checkStuck(){
  if(mode==='lab'){ labAfter(); return; }            // (Lab) a puzzle is never game over: it is judged (lab.js)
  if(chDone) return;                                 // (E1) a finished Challenge round is not stuck: its end card is on the way
  stuck=!anyFits();
  syncActions();
  if(stuck&&toyLast()){ toyLastAsk(); return; }       // (toy) out of room with a charged crumb: the run holds for one cannonball (crumbtoy.js)
  if(stuck) setTimeout(()=>{ if(!dealing&&!anyFits()&&!toyLast()) gameOver(); },700);
}

/* The next tray is dealt after the clear has started, not inside the drop (plan 2.2). Choosing a hand
   is the most expensive thing the game does (~5-15 ms), and it used to run
   in the same input event as the clear, so the clear's first frame was the slowest frame of the game.
   Now the deal waits one frame, then runs in slices of DEAL_SLICE_MS at the end of each frame until it
   is done (a few frames; the same search as dealing it in one go). Pickups wait for it. */
let dealing=null;                                     // {it: dealSteps() generator, wait: frames before it starts}
function dealLater(){ if(!dealing) dealing={it:dealSteps(),wait:guide?CFG.GUIDE_WAIT:1}; }   // (1.1 D) a lesson's clear plays out before the next board
function stepDeal(){
  if(!dealing) return;
  if(dealing.wait>0){ dealing.wait--; return; }
  const end=performance.now()+CFG.DEAL_SLICE_MS;
  let r;
  do r=dealing.it.next(); while(!r.done && performance.now()<end);
  if(r.done){ dealing=null; checkStuck(); cookieDealt(); syncActions(); saveRun(); journeyDealt(); }   // (cookie) a bite out of the cookie, or perhaps a new one
}
function cancelDeal(){ if(dealing){ dealing.it.return(); dealing=null; } }   // a new run or a rescue deals its own tray

/* ═══════ input ═══════ */
// a tray piece's cell size: as big as trayCell allows, but a 5-long bar still fits its slot
const trayFit=s=>Math.min(trayCell,(B/3)*0.9/s.cols,trayH*0.9/s.rows);
function slotRect(i){ const w=B/3; return {x:bx+w*i,y:trayY,w,h:trayH}; }
// The drag. One rule decides everything the player sees and gets (plan 2.1, "one finger, one destination"):
//  - only the pointer that picked the piece up moves or drops it (a second finger changes nothing);
//  - the landing slot is the nearest valid board spot within MAGNET_REACH cells of where the floating piece
//    is, per axis, kept until it drifts MAGNET_HOLD past that (no flicker at the edge);
//  - with a slot the piece is drawn seated in it and the lines it would clear light up; release puts it
//    exactly there. Without one there is no ghost, it floats, and release sends it back to the tray.
// drag.slot is that one answer: frame() draws from it and onUp() places from it.
// Which tray piece a press at (x,y) takes (a small, quick finger lands near a piece, not on it): anywhere below
// the board counts, and the slot's whole column is its target. An empty column hands off to the nearest piece.
function pickAt(x,y){
  if(y<by+B||x<bx-B/6||x>bx+B+B/6) return -1;
  let best=-1, bd=Infinity;
  for(let i=0;i<3;i++){
    if(!tray[i]) continue;
    const R=slotRect(i), d=Math.abs(x-(R.x+R.w/2));
    if(d<bd){ bd=d; best=i; }
  }
  return best;
}
// A press that came while the tray was dealing or an Avalanche was falling waits here and becomes a drag the moment
// play unlocks: {id,pt,downX,downY (where it landed: that decides the piece),x,y (where the finger is now),t0,why,slot,path}.
// Only its own pointer moves or ends it. Lifted, cancelled or interrupted before the unlock, it is dropped: nothing is picked up.
let pendingPress=null;
const inTrayZone=(x,y)=>y>=by+B&&x>=bx-B/6&&x<=bx+B+B/6;
function endPending(out){                             // out: up | cancel | bg | pause | lost | miss (the drag log keeps how every queued press ended)
  const p=pendingPress; pendingPress=null;
  if(p) try{ dragLogQueued(p,out); }catch(_){}          // the log is best-effort: it can never keep a press alive
}
function onDown(e){
  if(drag&&e.isPrimary&&e.pointerType==='touch'&&e.pointerId!==drag.id&&state==='play'&&!paused){   // a first finger lands while a piece is still "held": that finger's lift was lost, so the piece goes home instead of hanging there
    if(tray[drag.i]) sendBack(); hapSelect('end'); drag=null; return;
  }
  if(pendingPress&&e.pointerId!==pendingPress.id){     // a press is already waiting: a second finger changes nothing...
    if(!(e.isPrimary&&e.pointerType==='touch')) return;
    endPending('lost');                                // ...but a new first finger means the waiting one's lift was lost: it is dropped and this press goes on as usual
  }
  if(state!=='play'||paused||drag) return;   // one drag at a time (a second finger can't pick up another piece)
  if(stuck&&toyLast()) return;               // (toy) the last chance: no piece fits, the only move is the crumb
  if(labBusy()) return;                      // (Lab) a try is being judged
  if(e.target&&e.target.closest&&e.target.closest('button')) return;
  if(CFG.AVA_PRESS_ENDS&&avaBusy()&&!dealing&&inTrayZone(e.clientX,e.clientY)&&typeof avaFinish==='function') avaFinish();   // (top tier) a press ends the fall's picture at once
  if(dealing||avaBusy()){                    // taken the moment the new tray appears (stepPending)
    if(pendingPress||!inTrayZone(e.clientX,e.clientY)) return;
    pendingPress={id:e.pointerId,pt:e.pointerType,downX:e.clientX,downY:e.clientY,x:e.clientX,y:e.clientY,
                  t0:performance.now(),why:avaBusy()?'ava':'deal',slot:clamp(Math.floor((e.clientX-bx)/(B/3)),0,2),path:0};
    return;
  }
  startDrag(e.pointerId,e.clientX,e.clientY,e.pointerType);
}
// Vertical home-above-finger ceiling (cells): bounded by CFG.DRAG_OY_MAX and by the room below homeY needed to pull
// a 1-row piece off row N-1 (MAGNET_REACH + MAGNET_HOLD - 0.5 - HOME_Y_OFF) plus a 0.12-cell margin above Hb.
function dragOyMax(){
  const drop=Math.max(0,CFG.MAGNET_REACH+CFG.MAGNET_HOLD-0.5-CFG.HOME_Y_OFF)+0.12;
  return Math.max(CFG.DRAG_OY_MIN,Math.min(CFG.DRAG_OY_MAX,((Hb||H)-(by+B+CFG.HOME_Y_OFF*cell))/cell-drop));
}
// q: the queued press this drag comes from (stepPending). The piece is chosen where the press landed, not where the finger is now.
function startDrag(id,x,y,pt,q){
  ac();
  const downX=q?q.downX:x, downY=q?q.downY:y, now=performance.now(), t0=q?q.t0:now;
  const i=pickAt(downX,downY);
  if(i<0) return false;
  const s0=tray[i].s, R=slotRect(i), rel=!!CFG.DRAG_REL&&pt!=='mouse';
  const homeX=R.x+R.w/2, homeY=by+B+CFG.HOME_Y_OFF*cell;           // (relative drag) the piece's centre at pickup: over its slot, just below the board's edge
  let ox=0, oy=0, clx=0, cly=0;
  if(rel){                                            // the offset from finger to piece, fixed for the whole drag; the clamps only bite on an empty-slot handoff or a press at the screen's edge
    const rx=homeX-downX, ry=homeY-downY;
    ox=clamp(rx,-CFG.DRAG_OX_MAX*cell,CFG.DRAG_OX_MAX*cell); oy=clamp(ry,-dragOyMax()*cell,-CFG.DRAG_OY_MIN*cell);
    clx=ox!==rx?1:0; cly=oy!==ry?1:0;
  }
  const gn=rel?Math.max(1,+CFG.DRAG_GAIN||1):1;        // (drag speed) fixed for the whole drag
  drag={i,id,x,y,g:(CFG.FX_PICKUP_GROW&&!reduce)?0:1,s0:trayFit(s0)/cell,
        slot:null,snapK:0,sx:0,sy:0,lift:pt==='mouse'?CFG.MOUSE_LIFT:CFG.LIFT,tick:0,                 // snapK: 0 floating .. 1 seated; sx/sy: the seat being eased into
        rel,ox,oy,gn,hy:downY+oy,px:0,py:0,downX,downY,armed:!rel||!(CFG.TAP_GUARD>0)||Math.hypot(x-downX,y-downY)>=CFG.TAP_GUARD*cell,   // armed: the finger has travelled TAP_GUARD from touchdown (it stays armed)
        // the rest is for the drag log only
        t0,q:q?q.why:'',qMs:q?Math.max(1,Math.round(now-t0)):0,tapOx:(downX-homeX)/cell,tapOy:(downY-homeY)/cell,clx,cly,
        path:(q?q.path:0),hist:[{t:now,x,y}],f1:-1,g1:-1,dSlot:null,dT:-1,mSlot:null,pSlot:null,slotT:now};
  if(rel){ const p=dragClamp(downX+ox+gn*(x-downX),downY+oy+gn*(dragY(y)-dragY(downY))); drag.px=p.x; drag.py=p.y; }   // the home, plus what a queued press has already travelled (times the gain)
  updateSlot(); drag.mSlot=drag.slot; hesPick(); guideTouch(); hapSelect('start');
  drag.tick=1;                                        // from here on, a new landing cell ticks
  Sfx.pickup(); if(tray[i]&&tray[i].s.star) Sfx.starPick();
  return true;
}
function stepPending(){                               // called each frame: the deal finished and the player's finger is still down
  if(pendingPress&&!dealing&&avaBusy()&&!drag&&CFG.AVA_PRESS_ENDS&&typeof avaFinish==='function') avaFinish();   // (top tier) a press that waited out a deal does not then wait out the fall
  if(!pendingPress||dealing||avaBusy()||drag) return;
  const p=pendingPress;
  if(!(state==='play'&&!paused&&!(stuck&&toyLast())&&!labBusy())){ endPending('pause'); return; }
  pendingPress=null;
  if(!startDrag(p.id,p.x,p.y,p.pt,p)) try{ dragLogQueued(p,'miss'); }catch(_){}     // no piece there to take
}
function onMove(e){
  if(pendingPress&&e.pointerId===pendingPress.id){ const p=pendingPress; p.path+=Math.hypot(e.clientX-p.x,e.clientY-p.y); p.x=e.clientX; p.y=e.clientY; }
  if(!drag||paused||e.pointerId!==drag.id) return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  drag.path+=Math.hypot(dx,dy);
  if(drag.rel){ const p=dragClamp(drag.px+drag.gn*dx,drag.py+drag.gn*(dragY(e.clientY)-dragY(drag.y))); drag.px=p.x; drag.py=p.y; }   // (drag speed) the piece moves gain times the finger's step, then is kept in its box
  drag.x=e.clientX; drag.y=e.clientY;
  if(!drag.armed&&Math.hypot(drag.x-drag.downX,drag.y-drag.downY)>=CFG.TAP_GUARD*cell) drag.armed=true;
  drag.hist.push({t:performance.now(),x:drag.x,y:drag.y}); if(drag.hist.length>12) drag.hist.shift();
  updateSlot(); drag.mSlot=drag.slot;
}
// The release rule: the slot is worked out once more where the last move left the finger (not where the lift is reported),
// and the piece goes there, or home if there is none. A move across a cell boundary followed by a lift before the next
// frame therefore lands in a cell whose ghost was never drawn; the drag log records that (dSlot against cSlot).
function onUp(e){
  if(pendingPress&&e.pointerId===pendingPress.id) endPending('up');
  if(!drag||paused||e.pointerId!==drag.id) return;
  const t=tray[drag.i];
  if(t){
    updateSlot();
    try{ dragLogDrop(e,t.s); }catch(_){}               // before place(): it reads the board as the player saw it (best-effort: a log error never blocks the move)
    if(drag.slot) place(drag.i,drag.slot.r,drag.slot.c);
    else sendBack();
  }
  hapSelect('end'); drag=null;
}
function onCancel(e){
  if(pendingPress&&e.pointerId===pendingPress.id) endPending('cancel');                              // iOS took the touch away (a system gesture): the piece goes home
  if(!drag||e.pointerId!==drag.id) return;
  if(tray[drag.i]) sendBack();
  hapSelect('end'); drag=null;
}
function sendBack(){
  const s=tray[drag.i].s, R=slotRect(drag.i), p=drawnPos(), ts=trayFit(s);
  ret={i:drag.i,t:0,fx:p.x-(s.cols*cell)/2,fy:p.y-(s.rows*cell)/2,fs:cell,
       tx:R.x+(R.w-s.cols*ts)/2,ty:R.y+(R.h-s.rows*ts)/2,ts};
  Sfx.deny();
}
// Where the floating piece's centre is: exactly at the finger sideways, and LIFT cells between the finger
// and the piece's bottom edge, so every piece sits the same height above the thumb. The lift eases in
// with the pickup grow (drag.g) — that is the only motion between the finger and the floating piece.
// A relative drag (CFG.DRAG_REL, touch and pen) instead keeps the offset fixed at pickup (startDrag):
// the piece starts at its home above the slot and then moves CFG.DRAG_GAIN times as far as the finger moves, like a
// pointer with a sensitivity. The piece keeps its own position (drag.px, drag.py, its centre with the finger at drag.x,
// drag.y): each move adds gain times the finger's step and clamps it (dragClamp), so after the piece stops at the edge of
// its box a turn of the finger brings it back at once, with no dead zone. Gain 1 is the drag as it was: finger + offset, unclamped.
// For any finger point (x,y) this answers where the piece would be if the finger went there from drag.x, drag.y (slotAt, the log's uSlot).
function floatPosAt(x,y,s){
  if(drag.rel) return drag.gn===1?{x:x+drag.ox, y:y+drag.oy}:dragClamp(drag.px+drag.gn*(x-drag.x),drag.py+drag.gn*(dragY(y)-dragY(drag.y)));
  return {x, y:y-cell*drag.lift*easeOutCubic(drag.g)-s.rows*cell/2};
}
function floatPos(){ return floatPosAt(drag.x,drag.y,tray[drag.i].s); }
// (drag speed) The box a relative drag keeps the piece's centre in, so a fast finger can't fling it out of reach: one cell past
// the board on the left, right and top, and down to its home or the tray's middle, whichever is lower, so it can always be
// pulled back down to the tray to cancel. Only a gain above 1 uses it.
// A press can land in the strip under Hb (beside the home bar), where the finger has no room left to pull down. With a gain
// above 1 the piece is only home again when the finger is back at its touchdown, so up-and-down travel inside that strip is
// not counted: a finger that comes back down to Hb has the piece at its home, and a flat piece on the last row can still be pulled off.
const dragY=y=>drag&&drag.gn===1?y:Math.min(y,Hb||H);
function dragClamp(x,y){
  if(drag.gn===1) return {x,y};
  return {x:clamp(x,bx-cell,bx+B+cell), y:clamp(y,by-cell,Math.max(drag.hy,trayY+trayH/2))};
}
// Where the piece is drawn: the float, or the seat, blended by snapK (the seat/unseat ease).
function drawnPos(){
  const f=floatPos(), k=drag.snapK;
  return k<=0?f:{x:f.x+(drag.sx-f.x)*k, y:f.y+(drag.sy-f.y)*k};
}
// The landing slot for the piece floating with the finger at (x,y): the nearest legal cell (straight-line distance)
// among those within `reach` cells per axis; `cur`, the slot it is in, holds by MAGNET_HOLD. Changes nothing.
function slotAt(x,y,s,cur,reach=CFG.MAGNET_REACH){
  const f=floatPosAt(x,y,s);
  const fc=(f.x-s.cols*cell/2-bx)/cell, fr=(f.y-s.rows*cell/2-by)/cell;   // the piece's top-left, in fractional cells
  const cheb=(r,c)=>Math.max(Math.abs(r-fr),Math.abs(c-fc)), eu=(r,c)=>Math.hypot(r-fr,c-fc);
  let best=null, bd=Infinity;
  for(let r=Math.ceil(fr-reach);r<=Math.floor(fr+reach);r++)
    for(let c=Math.ceil(fc-reach);c<=Math.floor(fc+reach);c++){
      const d=eu(r,c);
      if(d<bd && canPlace(s,r,c,grid)){ bd=d; best={r,c}; }
    }
  // hysteresis: the slot it's in holds until it is clearly out of reach or clearly not the nearest
  if(cur && canPlace(s,cur.r,cur.c,grid) && cheb(cur.r,cur.c)<=reach+CFG.MAGNET_HOLD && (!best || eu(cur.r,cur.c)<=bd+CFG.MAGNET_HOLD*(drag&&drag.gn||1))) return cur;   // (drag speed) the same finger wobble moves the piece gain times as far, so the nearest-slot hold grows with it
  return best;
}
function updateSlot(){
  const t=tray[drag.i]; if(!t){ drag.slot=null; return; }
  if(!drag.armed){ drag.slot=null; return; }          // (tap guard) a tap or a twitch on the tray has no landing slot
  const cur=drag.slot, next=slotAt(drag.x,drag.y,t.s,cur);
  if(next===cur) return;
  const moved=next&&(!cur||cur.r!==next.r||cur.c!==next.c);
  drag.pSlot=cur; drag.slotT=performance.now();
  drag.slot=next;
  if(moved&&drag.tick) hapSelect('tick');             // a different legal cell under the piece: one light tick (never on pickup, never when it becomes none)
}
addEventListener('pointerdown',onDown,{passive:true});
addEventListener('pointermove',onMove,{passive:true});
addEventListener('pointerup',onUp,{passive:true,capture:true});          // capture: no element's own handler (the crumb toy stops its events) can keep a lift from ending the drag
addEventListener('pointercancel',onCancel,{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{      // backgrounded mid-drag: iOS may never send the cancel
  if(document.visibilityState!=='hidden') return;
  endPending('bg');                                     // a queued press does not survive the background either
  if(drag){ if(tray[drag.i]) sendBack(); hapSelect('end'); drag=null; }
  dragLogSave();
});

/* ═══════ the two drags (B by default, A = Settings > Classic drag) and the test build's local drag log (off unless CFG.FEEL_LAB) ═══════ */
function setFeel(p){ if(!FEEL[p]) return; CFG.FEEL_PRESET=p; Object.assign(CFG,FEEL[p]); }
// The drag log: the last DLOG_MAX drags and abandoned queued presses, kept on this phone only. Entries are added in memory;
// localStorage is written when the app goes to the background, when the hidden panel opens and on export, never while
// a piece is held or a frame is drawn. Field names are short because the whole log is copied out by hand.
const DLOG_KEY='crumble.draglog', DLOG_MAX=500;
const dlog={ses:CFG.FEEL_LAB?Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36):'',buf:[]};   // no dice drawn at load unless the log is on
const r2=v=>Math.round(v*100)/100, rc2=o=>o?[o.r,o.c]:null;
function dragLogPush(e){ dlog.buf.push(e); if(dlog.buf.length>DLOG_MAX) dlog.buf.shift(); }
function dragLogSave(){ if(!CFG.FEEL_LAB) return; try{ localStorage.setItem(DLOG_KEY,JSON.stringify(dlog.buf)); }catch(e){} }
function dragLogLoad(){ try{ const a=JSON.parse(localStorage.getItem(DLOG_KEY)||'[]'); if(Array.isArray(a)) dlog.buf=a.slice(-DLOG_MAX); }catch(e){} }
function dragLogClear(){ dlog.buf=[]; dragLogSave(); }
function dragLogQueued(p,out){                        // a queued press that did not become a drag
  if(!CFG.FEEL_LAB) return;
  const R=slotRect(p.slot);
  dragLogPush({type:'q',t:Date.now(),ses:dlog.ses,p:CFG.FEEL_PRESET,m:mode,why:p.why,qMs:Math.max(1,Math.round(performance.now()-p.t0)),out,
    tapOx:r2((p.downX-(R.x+R.w/2))/cell),tapOy:r2((p.downY-(by+B+CFG.HOME_Y_OFF*cell))/cell)});
}
function dragSpeed(now){                              // the finger's speed in cells/s over its last 35-80 ms of moves; 0 if it had stopped
  const h=drag.hist, end=h[h.length-1];
  if(h.length<2||now-end.t>80) return 0;
  let a=null;
  for(let k=h.length-2;k>=0;k--){ if(end.t-h[k].t>80) break; a=h[k]; if(end.t-a.t>=35) break; }
  if(!a) return 0;
  return Math.hypot(end.x-a.x,end.y-a.y)/cell/(Math.max(8,end.t-a.t)/1000);
}
const linesIf=(s,r,c)=>{ if(s.star) return 1; const g=grid.map(row=>row.slice()); for(const [dr,dc] of s.cells) g[r+dr][c+dc]=1; const L=linesFor(g); return L.rows.length+L.cols.length; };
// One entry per released drag, written in onUp() after the slot is decided and before the piece is placed.
// The four slot answers are kept apart: dSlot (the ghost of the last frame drawn), mSlot (after the last move),
// uSlot (what the lift's own coordinates would give) and cSlot (where it went).
function dragLogDrop(e,s){
  if(!CFG.FEEL_LAB) return;
  const now=performance.now(), d=drag, c=d.slot, guard=CFG.TAP_GUARD>0&&d.rel?CFG.TAP_GUARD:0;
  const upOk=Number.isFinite(e.clientX)&&Number.isFinite(e.clientY);
  const upArm=upOk&&Math.hypot(e.clientX-d.downX,e.clientY-d.downY)/cell>=guard;
  const f=floatPos(), fc=(f.x-s.cols*cell/2-bx)/cell, fr=(f.y-s.rows*cell/2-by)/cell;
  const kind=c?'commit':!d.armed?'tap':f.y>by+B?'cancel':'return';   // cancel: let go with the piece's centre below the board (pulled back to the tray); return: let go over the board with no slot
  let altClr=null;
  if(c&&!linesIf(s,c.r,c.c)){                         // a clue only: a legal cell within one cell that would have cleared a line when the committed one cleared none
    const dC=Math.hypot(c.r-fr,c.c-fc); let bd=Infinity;
    for(let r=Math.ceil(fr-1);r<=Math.floor(fr+1);r++) for(let q=Math.ceil(fc-1);q<=Math.floor(fc+1);q++){
      const dd=Math.hypot(r-fr,q-fc);
      if(dd<bd&&(r!==c.r||q!==c.c)&&canPlace(s,r,q,grid)&&linesIf(s,r,q)){ bd=dd; altClr=[r,q,r2(dd-dC)]; }
    }
  }
  dragLogPush({type:'d',t:Date.now(),ses:dlog.ses,p:CFG.FEEL_PRESET,gs:CFG.GHOST_STYLE,m:mode,sh:SHAPES.indexOf(s),
    q:d.q,qMs:d.qMs,ms:Math.round(now-d.t0),f1Ms:d.f1<0?-1:Math.round(d.f1-d.t0),g1Ms:d.g1<0?-1:Math.round(d.g1-d.t0),
    tapOx:r2(d.tapOx),tapOy:r2(d.tapOy),clx:d.clx,cly:d.cly,gn:d.gn,
    path:r2(d.path/cell),dist:r2(Math.hypot(d.x-d.downX,d.y-d.downY)/cell),spd:r2(dragSpeed(now)),
    upOk:upOk?1:0,upDx:upOk?r2((e.clientX-d.x)/cell):null,upDy:upOk?r2((e.clientY-d.y)/cell):null,armed:d.armed?1:0,upArm:upArm?1:0,
    dSlot:rc2(d.dSlot),dAt:d.dT<0?-1:Math.round(now-d.dT),mSlot:rc2(d.mSlot),
    uSlot:upOk&&(d.armed||upArm)?rc2(slotAt(e.clientX,e.clientY,s,c)):null,cSlot:rc2(c),pSlot:rc2(d.pSlot),age:Math.round(now-d.slotT),
    kind,dr:c?r2(fr-c.r):null,dc:c?r2(fc-c.c):null,rfr:c?null:r2(fr),rfc:c?null:r2(fc),
    nearRet:kind==='return'?(slotAt(d.x,d.y,s,null,1.2)?1:0):0,altClr});
}
function dragLogExport(){                             // the text "Copy drag log" hands over: this session's header, then every entry
  dragLogSave();
  return JSON.stringify({ver:1,sha:CFG.BUILD_SHA,ua:navigator.userAgent,dpr:window.devicePixelRatio||1,W:innerWidth,H:innerHeight,cell:r2(cell),
    reduce:reduce?1:0,ses:dlog.ses,presetMap:{1:'A',2:'B'},gs:CFG.GHOST_STYLE,hap:CFG.HAPTICS&&Native.on()?1:0,ava:CFG.AVALANCHE?1:0,
    perf:dragPerf(),entries:dlog.buf});
}
if(CFG.FEEL_LAB){                                     // the ghost switch and the log outlast a restart, so two evenings make one log (the drag is saved with the settings)
  dragLogLoad();
  try{ if(localStorage.getItem('crumble.ghost')==='matte') CFG.GHOST_STYLE='matte'; }catch(e){}
}
