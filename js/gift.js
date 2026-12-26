// Crumble — Crumb's daily present: a small wrapped box on the logo's first tile, a few cookies in it, now and then a holiday hat.
// Plain script, loaded in order by index.html (after closet.js); shares globals with the other js/ files.
/* The day streak paid nothing, so there was no reason to open the game today and not tomorrow. Once the player has finished
   a game, a present waits on the C of the gem logo (js/home.js), across from the crumb on the M, on both home cards. It rides
   the logo's ripple and wiggles every few seconds. A tap: the lid pops, the cookies fly in an arc to the Closet button
   and each lands in the jar with the jar's clink (dareGift), the crumb hops, a line shows for GIFT_SAY_MS where the best
   and the streak stand (they are only hidden meanwhile: nothing on the card moves), and the present is gone until tomorrow.
   Cookies: one, and one more from each day in a row in CFG.GIFT_STEPS. A missed day starts again at day 1, and nothing says so.
   Holidays: while a holiday item's season is open and the player does not own it (closet.js seasonItem) the present wears that
   holiday's wrapping, and the first one opened also holds the item: owned, put on, one line from the crumb.
   The day logic takes the day key ('YYYY-MM-DD', the game's own dailyKey()) as an argument, so a test never waits for midnight.
   The present counts as opened, and is saved, on the tap; the cookies are paid as they land, and at once if the player leaves
   the menu or the app while they are still in the air (giftFlush), so none is ever lost.
   Opened, it still has something to say: the row with the best and the streak gets "+2 tomorrow" where that fits (giftNextShow,
   CFG.GIFT_NEXT). Waiting, it is pointed at from the game-over card, whose Home button wears the little box (giftPoint, CFG.GIFT_POINT).
   A clock that moved: a last day one day ahead of today (a flight west) means opened already; further ahead than that it was a
   wrong clock, and today's present is there.
   Saved: `crumble.gift` = {v:1, last:'YYYY-MM-DD', run: days in a row, total: presents ever opened}. Validated on load, merged
   by cloud.js (giftMerge). DOM only: CSS / Web Animations on transform and opacity, so the canvas pacing (fxBusy) has no part
   in it. Reduced motion: no wiggle, no flight, the cookies are simply in the jar. Switch: CFG.GIFT. */
const GIFT_STORE='crumble.gift', GIFT_SAY_MS=3000;
const gift={st:{last:'',run:0,total:0},el:null,line:null,say:null,busy:false,fly:[],key:'',checkAt:0,next:''};

/* ── the days ── */
const giftDue=(key,last=gift.st.last)=>last!==key&&last!==addDays(key,1);   // today's present is not opened yet
const giftPlayed=()=>!!stats.fin;                       // a game has ended on screen, of any kind (save.js finMark); one begun and left is not enough
const giftReady=(key=dailyKey())=>!!CFG.GIFT&&giftPlayed()&&giftDue(key);
const giftDay=(key,st=gift.st)=>st.last&&st.last===addDays(key,-1)?st.run+1:1;   // which day in a row a present opened on `key` is
const giftCookies=day=>Math.max(1,CFG.GIFT_STEPS.filter(s=>day>=s).length);
// opened today: how many cookies tomorrow's present will hold; 0: today's still waits, or there is nothing to say
const giftNext=(key=dailyKey())=>{ const t=addDays(key,1); return CFG.GIFT&&CFG.GIFT_NEXT&&giftPlayed()&&!giftDue(key)&&giftDue(t)?giftCookies(giftDay(t)):0; };
const giftWrap=key=>(seasonItem(key)||{id:'plain'}).id;   // the wrapping of that day's present
function giftTake(key){                                // opened on `key`: counted and saved. {day, n: cookies to pay, item: a holiday item or null}; null if there is none today
  if(!giftReady(key)) return null;
  const s=gift.st, day=giftDay(key), item=seasonItem(key);
  s.run=day; s.last=key; s.total++;
  saveGift(); if(item) closetGive(item.id);
  return {day,n:giftCookies(day),item};
}

/* ── the store ── */
const giftValid=o=>!!o&&typeof o==='object'&&/^\d{4}-\d\d-\d\d$/.test(o.last||'')&&addDays(o.last,0)===o.last&&isInt(o.run,1,1e5)&&isInt(o.total,1,1e6);   // addDays: a real day of the calendar
function loadGift(){
  try{ const o=JSON.parse(localStorage.getItem(GIFT_STORE)||'null'); if(o&&o.v===1&&giftValid(o)) gift.st={last:o.last,run:o.run,total:Math.max(o.total,o.run)}; }catch(e){}
}
function saveGift(){
  try{ localStorage.setItem(GIFT_STORE,JSON.stringify({v:1,...gift.st})); }catch(e){}
  cloudDirty();
}
function giftMerge(o,today=dailyKey()){                // cloud.js: true if this phone's changed. The later day wins, like the play streak
  const me=gift.st;
  if(!giftValid(o)) return false;
  let {last,run}=me;
  if(o.last<=addDays(today,1)){                        // a copy from a phone whose clock is wrong must not hold presents back here
    if(o.last>last){ run=last&&addDays(last,1)===o.last?Math.max(o.run,run+1):o.run; last=o.last; }
    else if(o.last===last) run=Math.max(run,o.run);
    else if(addDays(o.last,1)===last) run=Math.max(run,o.run+1);
  }
  const total=Math.max(me.total,o.total);
  if(last===me.last&&run===me.run&&total===me.total) return false;
  gift.st={last,run,total}; return true;
}

/* ── the box: one drawing, a wrapping per holiday (the item's id) ── */
const GIFT_WRAP={                                      // b box, d its shaded side, l lid, r ribbon, x: the paper's pattern (inside the box, 7..37 x 20..39)
  plain:  {b:'#5B8CFF',d:'#3D66CF',l:'#7BA4FF',r:'#FFD34D',x:'<g fill="#A9C4FF"><circle cx="12" cy="26" r="1.4"/><circle cx="14" cy="34" r="1.4"/><circle cx="31" cy="25" r="1.4"/><circle cx="33" cy="33" r="1.4"/></g>'},
  santa:  {b:'#E5383B',d:'#B3242C',l:'#F4F7FB',r:'#2E9E5B',x:'<g stroke="#fff" stroke-width="1.1" stroke-linecap="round"><path d="M12.6 26v5.6M10.2 27.4l4.8 2.8M15 27.4l-4.8 2.8M31.8 27v5.6M29.4 28.4l4.8 2.8M34.2 28.4l-4.8 2.8"/></g>',
           t:'<circle cx="19.8" cy="14.4" r="1.7" fill="#E5383B" stroke="#3B2414" stroke-width=".9"/><circle cx="23.8" cy="14.6" r="1.7" fill="#E5383B" stroke="#3B2414" stroke-width=".9"/>'},
  hearts: {b:'#FF8FB3',d:'#E0648E',l:'#FFC2D6',r:'#E0244F',x:`<path d="${CL_HEART(12.6,29,.5)}${CL_HEART(31.6,30,.5)}" fill="#fff"/>`},
  bunny:  {b:'#8FE0C0',d:'#5FBE9A',l:'#FFF3B0',r:'#B79BFF',x:'<g fill="#fff"><circle cx="12" cy="26" r="1.7"/><circle cx="32" cy="33" r="1.7"/></g><g fill="#FF9DB8"><circle cx="14" cy="33.6" r="1.7"/><circle cx="31" cy="26" r="1.7"/></g>'},
  pumpkin:{b:'#6B3FA8',d:'#4C2A80',l:'#8457C4',r:'#FF8A2B',x:'<path d="M9.8 27.4l2.6-2.6.8 3zM16.6 27.4 14 24.8l-.4 3zM9.8 31.4q3.4 2.8 6.8 0q-1 4-3.4 4t-3.4-4zM28.4 27.4l2.6-2.6.8 3zM35.2 27.4l-2.6-2.6-.4 3zM28.4 31.4q3.4 2.8 6.8 0q-1 4-3.4 4t-3.4-4z" fill="#FFC24D"/>'},
};
function giftSvg(id){
  const w=GIFT_WRAP[id]||GIFT_WRAP.plain, o='stroke="#3B2414" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
  return `<svg viewBox="0 0 44 44" aria-hidden="true"><g class="bx"><rect x="6" y="20" width="32" height="22" rx="2.6" fill="${w.b}"/>${w.x}<path d="M6 37.4h32v2q0 2.6-2.6 2.6H8.6Q6 42 6 39.4z" fill="${w.d}"/>`+
    `<rect x="18.6" y="20" width="6.8" height="22" fill="${w.r}"/><rect x="6" y="20" width="32" height="22" rx="2.6" fill="none" ${o}/></g>`+
    `<g class="gl"><path d="M22 13.6C16.6 13 11.4 10.4 11.6 6.4c.4-4 7-3.6 10.4 7.2zM22 13.6c5.4-.6 10.6-3.2 10.4-7.2-.4-4-7-3.6-10.4 7.2z" fill="${w.r}" ${o}/>`+
    `<rect x="3.6" y="13.6" width="36.8" height="8" rx="2.4" fill="${w.l}" ${o}/><rect x="18.2" y="13.6" width="7.6" height="8" fill="${w.r}" stroke="#3B2414" stroke-width="1"/><path d="M6.8 16h8" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>${w.t||''}</g></svg>`;
}
function giftInit(){
  const b=document.createElement('button'); b.id='heroGift'; b.type='button'; b.hidden=true; b.setAttribute('aria-label',"Open today's present");
  b.innerHTML='<span class="gd"></span>'; b.onclick=e=>{ e.stopPropagation(); giftOpen(); };
  const mk=(id)=>{ const p=document.createElement('p'); p.id=id; p.hidden=true; p.setAttribute('role','status'); return p; };
  gift.el=b; gift.line=mk('giftLine'); gift.say=mk('heroSay');
  hero.el.append(b,gift.line,gift.say);
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') giftFlush(); });
  addEventListener('pagehide',giftFlush);
}
// homeFrame: twice a second while a home card is up (so midnight, a first finished game or a cloud copy shows by itself); now: at once
function giftSync(now){
  if(now&&now<gift.checkAt) return; gift.checkAt=performance.now()+500;
  if(gift.busy) return;
  const k=dailyKey(), on=giftReady(k), w=on?giftWrap(k):'';
  if(hero.card) giftNextShow(hero.card);
  if(w===gift.key) return; gift.key=w;
  gift.el.hidden=!on; if(!on) return;
  gift.el.firstChild.innerHTML=giftSvg(w); gift.el.dataset.wrap=w;
  if(reduce) return;                                   // in step with the tile it sits on: the ripple's clock is the C's
  const wave=n=>n.getAnimations().find(a=>a.animationName==='ltWave'), a=wave(gift.el), c=wave(hero.tiles[0]);
  if(a&&c&&c.startTime!==null) a.startTime=c.startTime;
}
// the row on the home card: "+2 tomorrow" after the best and the streak, once today's is opened. Only on the line they already
// have: tried as it is, then with every chip a little slimmer (.slim), else left out, so nothing on the card ever moves.
function giftNextShow(card,fresh){                     // fresh: homeFill has just rewritten the row
  const n=giftNext(), row=card.querySelector('.homeStats'), key=()=>card.id+n+'|'+W+'|'+U+'|'+document.fonts.status;
  if(!fresh&&key()===gift.next) return;
  const old=row.querySelector('.next'); if(old) old.remove();
  row.classList.remove('slim');
  if(n&&!row.hidden){
    const c=document.createElement('span'), one=()=>c.offsetTop===row.firstChild.offsetTop;
    c.className='next'; c.textContent='🎁 +'+n+' tomorrow'; c.setAttribute('role','img'); c.setAttribute('aria-label',"Tomorrow's present: "+n+(n===1?' cookie':' cookies'));
    row.append(c);
    if(!one()){ row.classList.add('slim'); if(!one()){ c.remove(); row.classList.remove('slim'); } }
  }
  gift.next=key();                                     // read last: measuring is what starts the font loading, and its arrival measures again
}
// the game-over card's Home button: the box that waits on the logo, small, before the word (gameOver, and whenever the card is back)
function giftPoint(){
  const b=el('overMenuBtn'), k=dailyKey(), on=CFG.GIFT_POINT&&giftReady(k);
  b.textContent='Home'; b.removeAttribute('aria-label'); if(!on) return;
  const s=document.createElement('span'); s.className='gp'; s.dataset.wrap=giftWrap(k); s.innerHTML=giftSvg(s.dataset.wrap);
  b.prepend(s); b.setAttribute('aria-label','Home, a present is waiting');
}
function giftEnter(){                                  // homeEnter: the present drops onto the C once the tile has landed
  giftSync(0);
  if(!gift.el.hidden&&!reduce) gift.el.firstChild.animate([
    {transform:'translateY(-200px) rotate(-10deg)',opacity:0},{transform:'translateY(2px) scale(1.12,.84)',opacity:1,offset:.6},
    {transform:'translateY(-6px) scale(.96,1.05)',offset:.8},{transform:'none',opacity:1}],{duration:560,delay:660,easing:'cubic-bezier(.45,0,.6,1)',fill:'backwards'});
}
function giftLeave(){ giftFlush(); giftHush(); }        // homeLeave: another card, or the game, takes the screen

/* ── opening it ── */
function giftOpen(){
  if(gift.busy||!hero.card) return;
  const key=dailyKey(), was={...closet.on}, r=giftTake(key);
  if(!r){ giftSync(0); return; }
  const card=hero.card, btn=el(card.id==='startCard'?'startCloset':'menuCloset'), box=gift.el.firstChild;
  toyPlay(0,t=>{ tone(t,{f0:300,f1:900,pdur:.08,dur:.12,vol:.07,type:'triangle'}); tone(t+.07,{f0:1175,pdur:.02,dur:.2,vol:.04,type:'triangle'}); });
  haptic('achieve');
  giftSay(r);
  if(reduce){ gift.fly=Array.from({length:r.n},()=>({})); giftFlush(); homeCrumbAct('hop',900); if(r.item) giftQuip(r.item); giftSync(0); return; }
  gift.busy=true; gift.el.classList.add('open');       // no more wiggle, no more taps
  const lid=box.querySelector('.gl'), end=box.animate([{transform:'none'},{transform:'scale(1.12,.8)',offset:.1},{transform:'scale(.94,1.1)',offset:.2},{transform:'none',offset:.3},{transform:'none',opacity:1,offset:.82},{transform:'scale(.5)',opacity:0}],{duration:1150,easing:'ease-out',fill:'forwards'});
  lid.animate([{transform:'none'},{transform:'translateY(3px)',offset:.12},{transform:'translate(-8px,-26px) rotate(-38deg)',opacity:1,offset:.5},{transform:'translate(-17px,-4px) rotate(-95deg)',opacity:0}],{duration:760,easing:'ease-out',fill:'forwards'});
  end.onfinish=end.oncancel=()=>{ gift.busy=false; gift.el.classList.remove('open'); gift.key='?'; giftSync(0); end.onfinish=end.oncancel=null; end.cancel(); };   // '?': draw it afresh (today's is gone, so it hides)
  const at=homeCenter(gift.el), to=homeCenter(btn);
  for(let i=0;i<r.n;i++){                              // one after another, each a little higher in the arc's start
    const f={btn}; gift.fly.push(f);
    f.t=setTimeout(()=>{ f.a=cookieHop(at[0]+(i-(r.n-1)/2)*8*U,at[1],to[0],to[1],[.7*U,1.5*U,.9*U],()=>giftPay(f)); },170+i*170);
  }
  if(r.item) giftThrow(r.item,was,at); else setTimeout(()=>{ if(hero.card) homeCrumbAct('hop',900); },260);
}
// a cookie is in the jar: once per cookie, however it got there (landed, or cut short by giftFlush)
function giftPay(f){
  if(f.paid) return; f.paid=true; gift.fly=gift.fly.filter(x=>x!==f);
  dareGift('gift');                                    // counts it, saves, the clink and the haptic; no dare chip or board crumb is up on the menu, so no second hop
  const g=goalsSub(); el('menuGoalsSub').textContent=g; el('startGoalsSub').textContent=g;
  closetSyncDot();
  if(f.btn&&!reduce) f.btn.animate([{transform:'none'},{transform:'scale(1.14)'},{transform:'none'}],{duration:260,easing:'ease-out'});
}
function giftFlush(){ for(const f of gift.fly.slice()){ clearTimeout(f.t); giftPay(f); if(f.a) f.a.cancel(); } }
// the holiday item hops out of the box onto the crumb (he already owns and wears it: only this drawing of him waits)
function giftThrow(d,was,at){
  const svg=hero.crumb.querySelector('svg'), c=homeCenter(hero.crumb), s=50*U, h=document.createElement('div');
  closetDress(svg,was);
  h.className='giftHat'; h.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true">'+(d.front||'')+'</svg>';
  h.style.cssText='left:'+(c[0]-s/2)+'px;top:'+(c[1]-s/2)+'px;width:'+s+'px;height:'+s+'px'; el('stage').append(h);   // it rests exactly where he wears it
  const dx=at[0]-c[0], dy=at[1]-c[1]+12*U, up=Math.max(0,Math.min(46*U,c[1]-s*.8));   // up: never off the top of a small phone
  const a=h.animate([{transform:`translate(${dx}px,${dy}px) scale(.3)`,opacity:0},{transform:`translate(${dx*.9}px,${dy-Math.min(26*U,up)}px) scale(.9) rotate(-20deg)`,opacity:1,offset:.25},
    {transform:`translate(${dx*.35}px,${-up}px) scale(1.15) rotate(12deg)`,offset:.65},{transform:'none',opacity:1}],{duration:820,delay:160,easing:'ease-in-out',fill:'both'});
  const land=()=>{ if(!h.isConnected) return; h.remove(); closetDressAll(); if(hero.card){ homeCrumbAct('hop',900); giftQuip(d); } };
  a.onfinish=a.oncancel=land; gift.hat=a;
}
/* ── the words ── */
function giftSay(r){                                   // the line under the logo: over the stats' place, which come back after it
  const t='Day '+r.day+' · +'+r.n+(r.n===1?' cookie':' cookies');
  gift.line.textContent=r.item?t+' and '+r.item.gets+'!':t+'. Back tomorrow for more.';
  gift.line.hidden=false; el('stage').classList.add('giftSaid');
  if(!reduce) gift.line.animate([{transform:'translateX(-50%) scale(.7)',opacity:0},{transform:'translateX(-50%)',opacity:1}],{duration:240,easing:'cubic-bezier(.3,1.5,.6,1)'});
  clearTimeout(giftSay.t); giftSay.t=setTimeout(()=>{ gift.line.hidden=true; el('stage').classList.remove('giftSaid'); },GIFT_SAY_MS);
}
function giftQuip(d){                                  // the crumb's own line about what he now wears, in a bubble beside him
  gift.say.textContent=d.say; gift.say.hidden=false;
  if(!reduce) gift.say.animate([{transform:'scale(.6)',opacity:0},{transform:'none',opacity:1}],{duration:200,easing:'cubic-bezier(.3,1.5,.6,1)'});
  clearTimeout(giftQuip.t); giftQuip.t=setTimeout(()=>{ gift.say.hidden=true; },GIFT_SAY_MS);
}
function giftHush(){
  clearTimeout(giftSay.t); clearTimeout(giftQuip.t); gift.line.hidden=gift.say.hidden=true; el('stage').classList.remove('giftSaid');
  if(gift.hat) gift.hat.cancel(); gift.hat=null;
}
giftInit();
