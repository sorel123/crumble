// Crumble — sky gifts: now and then something flies across the sky over the board; tap it in time and it pays a cookie.
// Plain script, loaded in order by index.html (after cookie.js); shares globals with the other js/ files.
/* The player's eyes never leave the tray and the board, so the travelling sky is only a backdrop. This gives it a surprise:
   a small flyer that turns up when it likes and has to be caught.
   When: Endless and Daily, Endless from the second game (CFG.INTRO_GIFTS); not in the guided first game. The first of a run comes
   SKY_GIFT_FIRST seconds in, later ones SKY_GIFT_GAP apart, rolled on its own dice (sgRnd; the dealer's Math.random never
   moves). The seconds are active play: the clock (sg.t) stands still while the game is paused or nothing has been touched
   for SKY_GIFT_IDLE seconds. A bigger moment (sgBig) has the screen to itself: the flyer looks again a second later.
   Where: the band of sky from the lowest thing in the HUD (the score, the chase bar, the dare chip) down to the board's cells.
   Under SKY_GIFT_BAND points of sky there is none (only the very smallest phones, with the chip on two lines). It shrinks to the band, but its tap
   target never goes under 44 points; what is left over hangs down, never up over the HUD's buttons.
   What: by the sky stop (sgLook): a balloon with a cookie on its string, a shooting star at night, a rocket in space. One in
   SKY_GIFT_GOLD is golden and pays SKY_GIFT_GOLD_PAYS.
   Caught: it pops, and each cookie goes through dareGift() into the jar (dares.js): it hops from the pop to the jar on the dare
   chip, or into Crumb's mouth when no chip is up. Missed: it just leaves. Pausing, a menu, the run's end, a turned screen or
   leaving the app take it away unpaid, and that does not count as a miss.
   How: DOM over the canvas, moved by Web Animations on transform only, so it costs the canvas nothing and is not in fxBusy
   (only the cookie's hop is, as dare.hop). Touches: only the target takes them, and its pointerdown stops there (like the crumb
   toy's), so the game never sees a press that caught something. Moves and lifts pass through, so a drag under way is not disturbed.
   Reduced motion: it still crosses (it is play, not decoration), without the bob; the pop is a plain fade, the cookie just lands.
   Off with the mascot or with Settings > Look > Advanced "Crumb's dares and cookies". Switch: CFG.SKY_GIFT (Admin).
   Saved: `crumble.sky` = {v:1, seen, told, miss, caught}: Crumb's two lines said, the misses before the first catch (0-3), the catches. */
const SG_STORE='crumble.sky';
const sg={st:{seen:false,told:false,miss:0,caught:0},t:0,next:-1,last:0,f:null,hintTo:0};   // t: active seconds this run; next: when the next flyer is due (-1: not rolled yet); f: the flyer in the air
let sgSeed=(Date.now()%2147483646)+1;                    // its own dice
const sgRnd=()=>(sgSeed=(sgSeed*16807)%2147483647)/2147483647;
const sgRoll=([a,b])=>a+(b-a)*sgRnd();
const sgOn=()=>!!CFG.SKY_GIFT&&!!CFG.DARES&&!!CFG.FX_MASCOT&&(mode==='endless'||mode==='daily')&&!guide&&!ck.off&&introAt(CFG.INTRO_GIFTS);   // ck.off: the rest of the guided first game
const sgBig=()=>!!(stuck||dealing||!tray.some(Boolean)||ava.live||sweepShow||goldenCele||banners.length||bands.length||toy.fire||toy.sl);   // something bigger has the screen

/* ── saved ── */
function loadSky(){
  try{
    const o=JSON.parse(localStorage.getItem(SG_STORE)||'null'), s=sg.st;
    if(!o||o.v!==1) return;
    if(typeof o.seen==='boolean') s.seen=o.seen;
    if(typeof o.told==='boolean') s.told=o.told;
    if(isInt(o.miss,0,3)) s.miss=o.miss;
    if(isInt(o.caught,0,1e6)) s.caught=o.caught;
  }catch(e){}
}
function saveSky(){ try{ localStorage.setItem(SG_STORE,JSON.stringify({v:1,...sg.st})); }catch(e){} }

/* ── the pictures: 48 x 48, all flying to the right (mirrored for the other way) ── */
const SG_OL='stroke="#3B2414" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';   // a touch heavier than the closet's: these are drawn small and move
const sgHalo=d=>`<path d="${d}" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="4.4" stroke-linejoin="round"/>`;   // a light rim, so the dark outline reads on a night sky
const sgCookie=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#D9A05B" ${SG_OL}/><path d="M${x-r*.55} ${y-r*.35}q${r*.25} ${-r*.4} ${r*.65} ${-r*.35}" fill="none" stroke="#F2CE92" stroke-width="1.3" stroke-linecap="round"/>`
  +[[-.3,.2,.19],[.32,-.22,.18],[.28,.42,.17],[-.1,-.2,.12]].map(([u,v,s])=>`<circle cx="${x+u*r}" cy="${y+v*r}" r="${s*r}" fill="#4A2A12"/>`).join('');
const sgTwinkle=(x,y,r)=>`<path class="tw" d="M${x} ${y-r}q${r*.2} ${r*.8} ${r} ${r}q${-r*.8} ${r*.2} ${-r} ${r}q${-r*.2} ${-r*.8} ${-r} ${-r}q${r*.8} ${-r*.2} ${r} ${-r}z" fill="#FFF7D0" stroke="#A86A00" stroke-width=".7"/>`;
const SG_ART={
  balloon(g){                                            // the string hangs a little behind, as if towed
    const b='M24 1.6c7.6 0 13 5.4 13 12.7 0 7.2-6 13-11.2 15.4l1.6 3h-6.8l1.6-3C17 27.3 11 21.5 11 14.3 11 7 16.4 1.6 24 1.6z';
    return `<path d="M24 29.4q-3.6 2.4-1.6 6" fill="none" stroke="#FFF6E3" stroke-width="3.2" stroke-linecap="round"/><path d="M24 29.4q-3.6 2.4-1.6 6" fill="none" ${SG_OL}/>`
      +`<g transform="translate(24 0) scale(.9) translate(-24 0)">${sgHalo(b)}<path d="${b}" fill="${g?'#FFC72E':'#F2545B'}" ${SG_OL}/>`
      +`<path d="M34.6 10.4c1.6 7.4-3 14-9.6 17.4 4.6-4.6 8-9.8 9.6-17.4z" fill="${g?'#E89A00':'#C4303F'}"/>`
      +`<path d="M15.2 14.6c0-4.2 2.4-7.4 6-8.6" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".9"/><circle cx="15.8" cy="19" r="1.3" fill="#fff" opacity=".9"/>`
      +(g?`<path d="M25 10.4l1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z" fill="#FFF3B0" stroke="#A86A00" stroke-width="1" stroke-linejoin="round"/>`:'')
      +'</g>'+sgCookie(22.4,41.2,6.4);
  },
  star(g){                                               // a rounded star with a face, leaning into its flight, and a tail that fades out behind it
    const s='M34 9.6c.9-1.7 2.7-1.7 3.4.1l2 5.1 5.4.5c1.9.2 2.5 2.2 1.1 3.4l-4.1 3.6 1.2 5.4c.4 1.8-1.3 3-2.8 2l-4.6-2.9-4.7 2.8c-1.6.9-3.2-.4-2.7-2.1l1.4-5.3-4-3.7c-1.4-1.3-.7-3.3 1.2-3.4l5.4-.4z';
    const [c0,c1,f,sh]=g?['#FFB300','#FFF0A8','#FFC72E','#E89A00']:['#6FC3FF','#F2FBFF','#FFF3C4','#F0CF7A'];
    return `<defs><linearGradient id="sgTail${+g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c0}" stop-opacity="0"/><stop offset=".55" stop-color="${c0}" stop-opacity=".6"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs>`
      +`<g transform="translate(24 24) scale(1.35) translate(-30 -20)"><path d="M36 12.6C22 13.6 4 18-14 27.4 6 26.6 22 28.4 35 30z" fill="url(#sgTail${+g})"/>`
      +`<path d="M22 19.6Q10 21-1 25" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>`
      +`<g transform="rotate(12 35 21)">${sgHalo(s)}<path d="${s}" fill="${f}" ${SG_OL}/><path d="M43.4 17.6l-3.6 3.6 1.1 5.6-5-2.8-4.9 2.9q5.6-3 7.6-9.3z" fill="${sh}" opacity=".7"/>`
      +`<ellipse cx="33.2" cy="19.6" rx="1.3" ry="1.8" fill="#3B2414"/><ellipse cx="38.4" cy="19.6" rx="1.3" ry="1.8" fill="#3B2414"/><path d="M34.2 23q1.6 1.5 3.2 0" fill="none" stroke="#3B2414" stroke-width="1.3" stroke-linecap="round"/></g></g>`;
  },
  rocket(g){                                             // a fat little rocket with a cookie at its window
    const b='M8.6 15.4c9-5.6 22-6 30.4 1.2 3 2.6 5.4 5 6.8 7.4-1.4 2.4-3.8 4.8-6.8 7.4-8.4 7.2-21.4 6.8-30.4 1.2-2-5.6-2-11.6 0-17.2z';
    const [w,wd,r]=g?['#FFC72E','#E89A00','#FFF0A8']:['#F4F1EA','#CFC8BC','#F2545B'];
    return `<g class="fl"><path d="M8 17.4C1 18-5.6 20.4-10.6 24-5.6 27.6 1 30 8 30.6z" fill="#FF8A1F" ${SG_OL}/><path d="M8.4 20.4C3.6 21-.6 22.2-3.4 24-.6 25.8 3.6 27 8.4 27.6z" fill="#FFE27A"/></g>`
      +sgHalo(b)+`<path d="M20 13.4C16.6 8 12 5 5.4 4.6c1.4 4 2.2 7.6 2.2 12zM20 34.6C16.6 40 12 43 5.4 43.4c1.4-4 2.2-7.6 2.2-12z" fill="${g?'#F2545B':r}" ${SG_OL}/>`
      +`<path d="${b}" fill="${w}" ${SG_OL}/><path d="M8.8 32c9 5 21 5.2 29.6-1.6 2.8-2.2 5-4.2 6.4-6.2-9 5.6-24 7.4-37 4.2.2 1.2.5 2.4 1 3.6z" fill="${wd}"/>`
      +`<path d="M35.6 14.2c-1.9 6.4-1.9 13.2 0 19.6 1.2-.7 2.3-1.5 3.4-2.4 3-2.6 5.4-5 6.8-7.4-1.4-2.4-3.8-4.8-6.8-7.4-1.1-.9-2.2-1.7-3.4-2.4z" fill="${r}" ${SG_OL}/>`
      +`<path d="M13 17q7-3.4 14.6-2.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>`
      +`<circle cx="23.6" cy="24" r="7.4" fill="#7FD4F5" ${SG_OL}/>`+sgCookie(23.6,24.2,4.6);
  },
};
const sgLook=()=>{ const k=skyStop(); return k>=5?'rocket':k>=3?'star':'balloon'; };   // Dawn, Day, Golden hour / Night, Aurora / Space and past it
const sgSvg=(look,gold)=>`<svg viewBox="0 0 48 48" aria-hidden="true">${SG_ART[look](gold)}${gold?sgTwinkle(5,8,4.6)+sgTwinkle(44,40,3.8)+sgTwinkle(43,5,3):''}</svg>`;

/* ── the flight ── */
function sgBand(){                                       // the free sky: from the lowest thing in the HUD to the board's cells
  let top=0;
  for(const id of ['scoreBox','bestBox','pauseBtn','dareChip']){ const n=el(id); if(n&&!n.hidden) top=Math.max(top,uiRect(n).bottom); }
  return {top,h:by-top};
}
function sgLaunch(){                                     // false: no room in the sky
  const b=sgBand(); if(b.h<CFG.SKY_GIFT_BAND) return false;
  const S=Math.min(b.h,54*U), hit=Math.max(44,S), room=b.h-S, bob=reduce?0:Math.min(7*U,room/2);
  const y=b.top+bob+(room-2*bob)*sgRnd()*.6;             // the upper part of the band: over Crumb's head
  const ltr=sgRnd()<.5, gold=sgRnd()*CFG.SKY_GIFT_GOLD<1, look=sgLook();
  const d=document.createElement('div'); d.className='skyGift '+look+(gold?' gold':'')+(reduce?' rm':''); d.setAttribute('aria-hidden','true');
  d.innerHTML=`<div class="bob"><div class="hit"><div class="art">${sgSvg(look,gold)}</div></div></div>`;
  d.style.top=y+'px';
  const h=d.querySelector('.hit'), a=d.querySelector('.art');
  h.style.width=h.style.height=hit+'px'; h.style.left=-hit/2+'px';   // centred across; down, it starts where the picture does
  a.style.width=a.style.height=S+'px'; if(!ltr) a.firstElementChild.style.transform='scaleX(-1)';
  el('stage').appendChild(d);
  const x0=-S*1.3, x1=W+S*1.3, ends=ltr?[x0,x1]:[x1,x0];   // from off one edge to off the other, tail and all
  const f={el:d,gold,look,W,by,done:false};
  f.fly=d.animate(ends.map(x=>({transform:`translateX(${x}px)`})),{duration:CFG.SKY_GIFT_MS,easing:'linear',fill:'both'});
  if(bob>0) f.bob=d.firstElementChild.animate([{transform:`translateY(${-bob}px)`},{transform:`translateY(${bob}px)`}],{duration:1150,iterations:Infinity,direction:'alternate',easing:'ease-in-out'});
  f.fly.onfinish=()=>sgMissed(f);
  h.addEventListener('pointerdown',e=>{ e.stopPropagation(); sgCatch(f); });   // the game's own pointerdown never sees it: no piece is picked up
  sg.f=f;
  return true;
}
function sgDrop(){ const f=sg.f; if(!f) return; sg.f=null; f.done=true; f.fly.onfinish=null; f.fly.cancel(); f.el.remove(); }   // taken away, unpaid and not a miss
function sgMissed(f){                                    // it left by itself
  if(f.done||sg.f!==f) return;
  const seen=state==='play'&&!paused; sgDrop();
  if(!seen||sg.st.caught>0||sg.st.told) return;
  sg.st.miss=Math.min(3,sg.st.miss+1); saveSky();
  if(sg.st.miss>=3) sg.hintTo=performance.now()+8000;   // sgStep says it when the board is quiet; not in time, the next miss asks again
}
function sgCatch(f){
  if(f.done||sg.f!==f) return;
  if(state!=='play'||paused){ sgDrop(); return; }        // the frame that takes it away has not come yet
  f.done=true; sg.f=null; f.fly.onfinish=null;
  const r=f.el.querySelector('.art').getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2, n=f.gold?CFG.SKY_GIFT_GOLD_PAYS:1;
  sg.st.caught++; sg.st.seen=true; saveSky();            // (a player who catches one needs no telling)
  sgPop(f);
  haptic('cookie');
  toyPlay(0,t=>{ tone(t,{f0:980,f1:210,pdur:.05,dur:.07,vol:.09,type:'sine'}); tone(t+.012,{f0:1900,f1:900,pdur:.03,dur:.04,vol:.025,type:'triangle'});   // pop
    if(f.gold) [1047,1319,1568,2093].forEach((h,i)=>tone(t+.07+i*.06,{f0:h,pdur:.02,dur:.16,vol:.035,type:'triangle'})); });
  for(let k=0;k<n;k++){ dare.from={x,y,wait:k*130}; dareGift('sky'); }   // each cookie hops from the pop, one after the other
  dare.from=null;                                        // (never left over for a dare's own cookie)
}
function sgPop(f){                                       // it swells and is gone, with a few sparks; reduced motion: it fades
  const a=f.el.querySelector('.art'), S=a.offsetWidth;
  f.fly.pause(); if(f.bob) f.bob.pause(); f.el.classList.add('popped');
  const fade=a.animate(reduce?[{opacity:1},{opacity:0}]:[{transform:'none',opacity:1},{transform:'scale(1.28)',opacity:1,offset:.35},{transform:'scale(1.5)',opacity:0}],{duration:reduce?200:240,easing:'ease-out',fill:'forwards'});
  if(reduce){ fade.onfinish=()=>f.el.remove(); return; }
  const cols=f.gold?['#FFD34D','#FFF3B0','#FFA800']:f.look==='star'?['#FFF3C4','#8FD0FF','#FFFFFF']:['#F2545B','#FFE27A','#FFFFFF'];
  let last=null;
  for(let k=0;k<8;k++){
    const s=document.createElement('i'), an=k*Math.PI/4+.3, R=S*(k%2?.95:.7); s.className='spark'; s.style.background=cols[k%3];
    s.style.top=S/2+'px'; f.el.firstElementChild.appendChild(s);
    const dx=Math.cos(an), dy=Math.sin(an);
    last=s.animate([{transform:`translate(${dx*S*.25}px,${dy*S*.25}px) scale(1.2)`,opacity:1},{transform:`translate(${dx*R}px,${dy*R}px) scale(.3)`,opacity:0}],{duration:420,easing:'cubic-bezier(.1,.7,.4,1)',fill:'both'});
  }
  last.onfinish=()=>f.el.remove();
}
/* ── the clock: mascot.js mascotStep calls this every drawn frame; shown = the crumb is on screen (no menu over the game) ── */
function sgRunReset(){ sgDrop(); sg.t=0; sg.next=-1; sg.hintTo=0; }   // flow.js clearRunFx: a new or restored run
function sgStep(now,shown){
  const dt=Math.max(0,Math.min(250,now-sg.last))/1000; sg.last=now;   // (a paced frame is 66 ms, a paused one 200; more than that was not play)
  const live=shown&&state==='play'&&!paused&&sgOn(), f=sg.f;
  if(f&&(!live||f.W!==W||f.by!==by)) sgDrop();
  if(!live) return;
  if(now-lastInput<CFG.SKY_GIFT_IDLE*1000) sg.t+=dt;
  if(sg.next<0) sg.next=sgRoll(CFG.SKY_GIFT_FIRST);
  if(!sg.f&&sg.t>=sg.next) sg.next=sg.t+(!sgBig()&&sgLaunch()?sgRoll(CFG.SKY_GIFT_GAP):1);
  // Crumb's two lines, by his normal rules (his gap, his tray budget): refused now, they try again while they still make sense
  if(sg.f&&!sg.st.seen&&dareQuiet(now)&&sayLine('skyUp')){ sg.st.seen=true; saveSky(); }
  if(sg.hintTo&&(now>sg.hintTo||(dareQuiet(now)&&sayLine('skyTap')))){ if(now<=sg.hintTo){ sg.st.told=true; saveSky(); } sg.hintTo=0; }
}
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') sgDrop(); });   // no frame will come to take it away
