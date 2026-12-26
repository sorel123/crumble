// Crumble — every run pays: the oven bakes cookies out of cleared lines, and the game-over card shows what the run earned.
// Plain script, loaded in order by index.html (after closet.js); shares globals with the other js/ files.
/* A run used to carry nothing over but the odd dare cookie. Now every line counts toward Crumb's jar, and the card says so at the
   moment the player decides whether to play again.
   The oven (CFG.BAKE): in Endless, Daily and Challenge (not Adventure or the Lab) place() puts a drop's lines in,
   the Avalanche's included: exactly what it adds to stats.lines. A full oven bakes one cookie into the jar and the
   rest carries over. The curve: BAKE_FIRST lines for the first cookie ever, BAKE_STEP more for each one after, BAKE_MAX at
   most (10, 20, 30, 40, 50, 50...), so the first cookies come fast and the price then stands still. No dice, nothing lost.
   Saved with the jar: `crumble.dares`.bake = {n: lines in the oven, made: cookies baked so far}; loaded and merged by bakeAt, the
   lines ever put in (cloud.js: the bigger one wins whole).
   The guided first game (CFG.PAY_FIRST): a drop made while its lessons run puts nothing in, they are not the player's own lines yet;
   from the first drop after them it is a run like any other. The goals reached in the lessons do pay, so the tally counts them, and the
   card shows the payout: that first card is where a new player decides whether to play again. Off: that whole game bakes nothing,
   tallies nothing and its card has no payout (pay.off).
   While playing, a cookie hops into the jar if the dare chip shows one (dareCookie). With no chip up (a new player's first games,
   Daily, Challenge) it pops out of the clear that baked it and hops into Crumb, who chomps it (CFG.BAKE_HOP); with no Crumb on the
   board either, nothing. Reduce Motion: only the clink. Only the very first gets a line from Crumb, unforced, so it waits for the
   hop and a quiet board (payStep) and is dropped with the run.
   The tally (pay.t): cookies this run earned, by source: dare, board (cookie.js), bake, goal, and whatever dareGift(name) is told.
   Counted only while a run is in play (or closing: a medal goal reached by the round that just ended is that round's), so a
   Lab or Bakery cookie, or the daily present opened on the menu, never lands in it. pay.l: lines this run put in the oven. The bar starts where the oven would stand
   without them, so a run left and resumed after another one still shows its own share. Both ride in the run save as `py`.
   The payout (payShow, from gameOver): "+N this run" counting up with a clink a cookie (PAY_CLINKS at most), the oven's bar
   sliding from the run's start to now with a flash per cookie baked, and one thing to want next: the cheapest closet item still
   for sale, worn by a little Crumb (a tap opens the closet over the card, at that item and ready to buy it if the player can afford it:
   CFG.PAY_POINT; Back finds the card as it was), or the goal closest to done once the closet is bought out. DOM and Web Animations only, so the canvas's frame pacing is not involved. The final state is in
   the page from the start and the animations play over it: Reduce Motion, or leaving early (paySettle), just has none. */
const PAY_MODES={endless:1,daily:1,challenge:1};
const PAY_CLINKS=5, PAY_BAR_MS=900, PAY_WAIT_MS=350, PAY_TICK_MS=150;
const pay={t:{},l:0,off:false,end:false,tell:false,anims:[],timers:[]};   // off: the guided first game with CFG.PAY_FIRST off; end: gameOver is building the card; tell: the first cookie's line is due

/* ── the oven ── */
const bakeNeed=made=>Math.max(1,Math.min(CFG.BAKE_MAX,CFG.BAKE_FIRST+CFG.BAKE_STEP*made));   // lines for the next cookie
const bakeAt=b=>{ let t=b.n; for(let k=0;k<b.made;k++) t+=bakeNeed(k); return t; };   // every line ever put in
function bakeFrom(total){                              // ...and back: the oven after `total` lines
  let n=Math.max(0,total), made=0;
  while(n>=bakeNeed(made)) n-=bakeNeed(made++);
  return {n,made};
}
function bakeRead(o){                                  // a saved oven, or null: whole numbers only, and never one that is already full (another curve's save)
  if(!o||typeof o!=='object'||!isInt(o.n,0,1e6)||!isInt(o.made,0,1e5)) return null;
  return {n:Math.min(o.n,bakeNeed(o.made)-1),made:o.made};
}
const payRunOn=()=>!!PAY_MODES[mode]&&!pay.off&&(!guide||!!CFG.PAY_FIRST);
// place(): this drop's lines, before the guide can end on it, so a lesson's last drop stays out too. rows, cols: the clear, for the hop
function payDrop(n,rows=[],cols=[]){
  if(guide){ if(!CFG.PAY_FIRST) pay.off=true; return; }
  if(!CFG.BAKE||n<=0||!payRunOn()) return;
  const b=dare.st.bake; let made=0;
  pay.l+=n; b.n+=n;
  while(b.n>=bakeNeed(b.made)){ b.n-=bakeNeed(b.made); b.made++; made++; }
  if(made){
    if(b.made===made) pay.tell=true;                     // the first ever
    dare.st.cookies+=made; payTally('bake',made);
  }
  saveDares();
  if(!made) return;
  if(dare.el&&!dare.el.hidden) dareCookie();             // the jar is on screen: a hop and a clink
  else if(CFG.BAKE_HOP&&masc.el&&!masc.el.hidden) payHop(made,rows,cols);
  else dare.jarShown=dare.st.cookies;
}
function payHop(made,rows,cols){                         // out of the middle of the clear and into Crumb, one after the other (as a golden flyer's do, skygift.js)
  const mid=[...rows.map(r=>[N/2,r+.5]),...cols.map(c=>[c+.5,N/2])]; if(!mid.length) mid.push([N/2,N/2]);
  const avg=i=>mid.reduce((a,m)=>a+m[i],0)/mid.length, x=bx+avg(0)*cell, y=by+avg(1)*cell;
  for(let k=0;k<(reduce?1:made);k++){ dare.from={x,y,wait:k*130}; dareCookie(); }   // Reduce Motion: nothing hops, so one clink for them all
}
function payStep(now){                                   // mascot.js mascotStep: the first baked cookie's line, once nothing bigger is going on
  if(pay.tell&&!dare.hop&&!dare.q.length&&dareQuiet(now)&&crumbSay(sayPick('baked'),0,'say dare')) pay.tell=false;   // the wide bubble: the line is longer than the plain one holds
}

/* ── the run's tally ── */
function payTally(src,n=1){
  if(!(payRunOn()&&(state==='play'||pay.end)&&!bk.open&&!hero.card)) return;   // (not the menu over a paused run: the day's present opened there is not the run's doing)
  pay.t[src]=(pay.t[src]|0)+n;
}
const paySum=()=>Object.values(pay.t).reduce((a,b)=>a+b,0);
function payRunReset(){ payStop(); pay.t={}; pay.l=0; pay.off=false; pay.end=false; pay.tell=false; }   // flow.js clearRunFx
const paySnap=()=>PAY_MODES[mode]?{t:{...pay.t},l:pay.l,o:pay.off||(guide&&!CFG.PAY_FIRST)?1:0}:null;   // save.js snapshot `py`
function payLoad(o){                                     // save.js restore (after clearRunFx): an older save starts its tally here
  if(!o||typeof o!=='object'||!PAY_MODES[mode]) return;
  if(o.o===1) pay.off=true;
  if(isInt(o.l,0,1e6)) pay.l=o.l;
  if(o.t&&typeof o.t==='object') for(const k in o.t) if(/^[a-z]{1,12}$/.test(k)&&isInt(o.t[k],1,1e4)) pay.t[k]=o.t[k];
}

/* ── the payout on the game-over card ── */
function payStop(){ pay.anims.forEach(a=>a.cancel()); pay.timers.forEach(clearTimeout); pay.anims=[]; pay.timers=[]; }
function paySettle(){                                    // everything at its end, at once
  payStop();
  const b=dare.st.bake, need=bakeNeed(b.made);
  el('payGain').textContent='🍪 +'+paySum()+' this run';
  el('payLines').textContent=b.n+' / '+need+' lines';
  el('payFill').style.transform='scaleX('+Math.min(1,b.n/need).toFixed(4)+')';
  payWant();
}
function payShow(){                                      // gameOver(), last: the card is up
  pay.end=false; payStop();
  const n=paySum(), on=payRunOn()&&(!!CFG.BAKE||n>0);
  el('payBox').hidden=!on; el('overCard').classList.toggle('pays',on); if(!on) return;   // .pays: the card's layout with the payout in it (a class, so it holds on every iOS the app runs on)
  el('payGain').hidden=!n; el('payOven').hidden=!CFG.BAKE;
  paySettle();
  if(reduce){ if(n) jarClink(); return; }
  if(n){                                                 // the count: a step a cookie, or PAY_CLINKS even steps for a bigger haul
    const steps=Math.min(n,PAY_CLINKS), g=el('payGain');
    g.textContent='🍪 +0 this run';
    for(let k=1;k<=steps;k++) pay.timers.push(setTimeout(()=>{
      g.textContent='🍪 +'+Math.round(n*k/steps)+' this run'; jarClink();
      pay.anims.push(g.animate([{transform:'none'},{transform:'scale(1.12)'},{transform:'none'}],{duration:140,easing:'ease-out'}));
    },PAY_WAIT_MS+k*PAY_TICK_MS));
  }
  if(CFG.BAKE&&pay.l>0) payBar();
}
function payBar(){                                       // the fill's whole trip as one animation: sampled along an ease-out, with a jump (full, then empty) at each cookie
  const to=bakeAt(dare.st.bake), from=Math.max(0,to-pay.l), a=bakeFrom(from), key=[], wraps=[];
  const at=v=>1-Math.cbrt(1-(v-from)/(to-from));         // when the bar passes v lines, 0..1 (the ease-out, inverted)
  let base=from-a.n, made=a.made;                        // lines at which this oven was empty
  const put=(v,o)=>key.push({transform:'scaleX('+Math.min(1,Math.max(0,(v-base)/bakeNeed(made))).toFixed(4)+')',offset:Math.min(1,o)});
  for(let k=0;k<=30;k++){
    const v=k===30?to:from+(to-from)*(1-Math.pow(1-k/30,3));
    while(v>=base+bakeNeed(made)){
      const full=base+bakeNeed(made), o=at(full);
      put(full,o); wraps.push(o); base=full; made++; put(full,o);
    }
    put(v,k/30);
  }
  pay.anims.push(el('payFill').animate(key,{duration:PAY_BAR_MS,delay:PAY_WAIT_MS,fill:'backwards'}));
  for(const o of wraps.slice(-8)) pay.anims.push(el('payFlash').animate([{opacity:.95},{opacity:0}],{duration:320,delay:PAY_WAIT_MS+o*PAY_BAR_MS,easing:'ease-out'}));
}
// the next thing to want: the cheapest item still for sale (not a feat's, not a holiday's: cookies buy neither), else the goal closest to done
// (weekly hat) this week's hat comes first of all while the player can afford it, else in its place by price, first among equals
function payItem(){
  const w=weekSale(); if(w&&closetCanBuy(w.id)) return w;
  return CLOSET.filter(d=>d.price>0&&!closet.own.has(d.id)&&weekOk(d)).sort((a,b)=>a.price-b.price||(b===w)-(a===w))[0]||null;
}
function payGoal(){
  let top=null;
  for(const f of goalFamilies()){ const n=goalRung(f); if(n&&(!top||f.val()/n>top.v/top.n)) top={f,n,v:f.val()}; }
  return top;
}
function payWant(){
  const d=payItem(), w=el('payWant'), p=el('payGoal'), g=d?null:payGoal();
  w.hidden=!d; p.hidden=!g;
  if(g) p.textContent=g.f.text(g.n)+' · '+Math.min(g.v,g.n)+' / '+g.n;
  if(!d) return;
  const more=d.price-closetSpendable();
  w.className=more>0?'':'buy'+(reduce?' rm':''); w.classList.toggle('week',d.week!==undefined);
  el('payFig').innerHTML='<div class="crumbFig idle rm"><div class="mb">'+MASCOT_SVG+'</div></div>';
  closetDress(el('payFig').querySelector('svg'),{head:'',face:'',neck:'',[d.slot]:d.id});
  const t=el('payTxt');
  if(d.week===undefined) t.textContent=d.name+' · '+(more>0?more+(more===1?' more cookie':' more cookies'):'get it!');
  else { t.textContent=d.name+'\n'; t.append(Object.assign(document.createElement('small'),{textContent:'This week · '+(more>0?more+' more':'get it!')})); }   // (weekly hat) the name, and under it when and how much: beside the replay a 4-inch phone has room for about 14 letters a line
}
const payRefresh=()=>{ if(!el('overCard').hidden&&!el('payBox').hidden) paySettle(); };   // the card is back (the closet, the menu, an iCloud merge): the row may want something else now
el('payWant').onclick=e=>{ e.stopPropagation(); paySettle(); const d=CFG.PAY_POINT&&payItem(); openCloset('over',d?d.id:''); };
