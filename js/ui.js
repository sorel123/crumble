// Crumble — Skins/worlds persistence and the player Settings panel.
// Plain script, loaded in order by index.html; shares globals with the other js/ files.
/* ═══════ skins + worlds — unlockable/discoverable, persisted in localStorage ═══════ */
const SKIN_STORE='crumble.skins';
const PICKABLE_SKINS=SKINS.filter(s=>!s.event);       // transformation skins never appear here
let unlocked=new Set(SKINS.filter(s=>s.unlock<=0 && !s.event).map(s=>s.id));
let tiltPicked=false;                                 // true only once the player (or Admin) explicitly uses the Tilt switch; unmarked legacy `tilt:true` saves start off
let homePick;                                         // (simple home) the player's own choice, once made: a visit with ?home= never saves its own
function isUnlocked(id){
  const k=SKINS.find(s=>s.id===id);
  if(k&&k.event) return CFG.UNLOCK_ALL_WORLDS||discoveredWorlds.has(id);       // an earned transformation look (plan 4.5d)
  return CFG.UNLOCK_ALL || unlocked.has(id);
}
function isWorldUnlocked(id){ return !TRANSFORMS[id] || CFG.UNLOCK_ALL_WORLDS || discoveredWorlds.has(id); }
function saveSkinSave(){
  try{ localStorage.setItem(SKIN_STORE,JSON.stringify({
    unlocked:[...unlocked], style:CFG.STYLE, motif:CFG.MOTIF,
    homeWorld:CFG.HOME_WORLD, discovered:[...discoveredWorlds], newLook,
    theme:CFG.THEME, sndSet:CFG.SND_SET, muted, music:CFG.MUSIC, musicPick:CFG.MUSIC_PICK, journey:CFG.JOURNEY_SKY, clear:CFG.CLEAR_STYLE, haptics:CFG.HAPTICS, glint:CFG.FX_ANTICIPATION, fire:CFG.FX_COMBO_FIRE, pc:CFG.FX_PIECE_COLOR_CLEAR, chase:CFG.FX_CHASE, mascot:CFG.FX_MASCOT, toy:CFG.FX_CRUMB_TOY, talk:CFG.FX_CRUMB_TALK, dares:CFG.DARES, tilt:CFG.TILT, tiltPicked, classic:CFG.FEEL_PRESET==='A', dg:CFG.DRAG_GAIN, av2:CFG.AVALANCHE, lone:CFG.LONELY, hs:homePick, gold:!!CFG.SPECIALS.golden, tl:CFG.FX_TIMELAPSE, lookV:2, sndV:3
  })); }catch(e){}
  cloudDirty();
}
function loadSkinSave(){
  try{
    const o=JSON.parse(localStorage.getItem(SKIN_STORE)||'{}');
    if(Array.isArray(o.unlocked)) o.unlocked.forEach(id=>{ if(SKINS.some(s=>s.id===id)) unlocked.add(id); });
    if(Array.isArray(o.discovered)) o.discovered.forEach(id=>{ if(TRANSFORMS[id]) discoveredWorlds.add(id); });
    newLook=!!o.newLook; syncLookDot();
    if(typeof o.style==='string' && isUnlocked(o.style)) CFG.STYLE=o.style;
    if(typeof o.motif==='string' && MOTIFS.some(m=>m.id===o.motif)) CFG.MOTIF=o.motif;
    if(typeof o.homeWorld==='string' && isWorldUnlocked(o.homeWorld)
      && (HOME_WORLDS.some(w=>w.id===o.homeWorld)||TRANSFORMS[o.homeWorld])) CFG.HOME_WORLD=o.homeWorld;
    if(THEMES.some(t=>t.id===o.theme)) CFG.THEME=o.theme;
    if(o.lookV!==2){ CFG.THEME='classic'; CFG.STYLE='jewel'; }   // 2026-10-30: everyone gets the new look once; Settings still changes it
    if(o.sndV!==3) CFG.SND_SET='original';                         // 2026-11-12: Original is the default again, for everyone once; Settings still changes it
    else if(typeof o.sndSet==='string' && SOUND_SETS[o.sndSet]) CFG.SND_SET=o.sndSet;
    if(typeof o.muted==='boolean') setMuted(o.muted,false);
    if(o.musicPick==='shuffle'||MUSIC_TRACKS.some(t=>t.id===o.musicPick)) CFG.MUSIC_PICK=o.musicPick;   // 7.4
    if(typeof o.journey==='boolean') CFG.JOURNEY_SKY=o.journey;     // (7.5b)
    if(o.clear==='crumble'||o.clear==='squash') CFG.CLEAR_STYLE=o.clear;   // Settings > Look > Clear effect: Crumble or Classic (the squash)
    if(typeof o.glint==='boolean'&&'FX_ANTICIPATION' in CFG) CFG.FX_ANTICIPATION=o.glint;   // Glints while dragging (7.5c)
    if(typeof o.haptics==='boolean') CFG.HAPTICS=o.haptics;           // (5.1) Settings > Sound > Haptics (app only)
    if(typeof o.fire==='boolean') CFG.FX_COMBO_FIRE=o.fire;            // Combo fire (7.5d)
    if(typeof o.pc==='boolean') CFG.FX_PIECE_COLOR_CLEAR=o.pc;        // (D) Clear in your piece's colour
    if(typeof o.chase==='boolean') CFG.FX_CHASE=o.chase;              // Chase your best (7.5e)
    if(typeof o.mascot==='boolean') CFG.FX_MASCOT=o.mascot;           // the mascot crumb (7.5f)
    if(typeof o.toy==='boolean') CFG.FX_CRUMB_TOY=o.toy;              // (toy) the crumb can be grabbed and flicked
    if(typeof o.talk==='boolean') CFG.FX_CRUMB_TALK=o.talk;           // (talk) the crumb's bubble and signs
    if(typeof o.dares==='boolean') CFG.DARES=o.dares;                 // (dares) Crumb's dares
    if(o.tiltPicked===true && typeof o.tilt==='boolean'){ tiltPicked=true; CFG.TILT=o.tilt; }   // (toy) lean the phone and it rolls; legacy unmarked saves start off
    if(typeof o.classic==='boolean') setFeel(o.classic?'A':'B');     // Settings > Classic drag (A); off or never set: the new drag (B)
    if(typeof o.dg==='number' && o.dg>=1 && o.dg<=3) CFG.DRAG_GAIN=Math.round(o.dg*10)/10;   // Settings > Drag speed (one of the four) or Advanced > Fine drag speed (1 to 3 by tenths); never set: CFG's default
    if(typeof o.av2==='boolean') CFG.AVALANCHE=o.av2;                // (Avalanche) the board falls on a streak (`ava` was the off-by-default trial: ignored, so everyone gets it once)
    if(typeof o.lone==='boolean') CFG.LONELY=o.lone;                 // (lonely) single gems crumble after a clear (a trial)
    if(typeof o.hs==='boolean') CFG.HOME_SIMPLE=homePick=o.hs;       // (simple home) four buttons, the rest under More
    if(typeof o.gold==='boolean') CFG.SPECIALS.golden=o.gold;        // the golden hand, on a player switch
    if(typeof o.tl==='boolean') CFG.FX_TIMELAPSE=o.tl;                // the game-over timelapse (7.5g)
    if(typeof o.music==='boolean') CFG.MUSIC=o.music; else if(o.muted===true) CFG.MUSIC=false;   // the player chose silence before music existed: keep it                // 6.8: music is on for everyone until the player turns it off
    syncSoundBtns();
  }catch(e){}
  const hm=new URLSearchParams(location.search).get('home'); if(hm==='4'||hm==='9') CFG.HOME_SIMPLE=hm==='4';   // ?home=4|9 beats the saved switch for this visit
}
// call whenever `best` changes; returns the names of any skins newly earned (never a priced one: those are only bought)
function checkUnlocks(){
  const news=[];
  for(const s of PICKABLE_SKINS) if(!s.price && !unlocked.has(s.id) && best>=s.unlock){ unlocked.add(s.id); news.push(s.name); }
  if(news.length){ saveSkinSave(); renderSkins(); if(el('lookGrid').children.length) renderLooks(); }
  return news;
}
function setSkin(id){
  if(!isUnlocked(id)) return;
  CFG.STYLE=id; if(!transform){ curSkin=id; buildCache(); }       // mid-transformation it applies when that ends
  renderSkins(); renderLooks(); saveSkinSave();
}
function setMotif(id){ CFG.MOTIF=id; buildCache(); renderMotifs(); renderLooks(); saveSkinSave(); }
function setWorld(id){
  if(!isWorldUnlocked(id)) return;
  CFG.HOME_WORLD=id;
  syncHomeSky();                                    // (with the journey sky on, the player's world shows in Adventure and when it is off)
  renderWorlds(); renderLooks(); saveSkinSave();
}
function renderSkins(){
  el('skinGrid').querySelectorAll('button').forEach(b=>{
    const s=SKINS.find(x=>x.id===b.dataset.id), ok=isUnlocked(s.id);
    b.disabled=!ok; b.setAttribute('aria-pressed',String(CFG.STYLE===s.id));
    b.hidden=!!s.price&&!ok&&!CFG.GEM_SHOP;             // (gem looks) not for sale: not listed
    const old=b.querySelector('.lock'); if(old) old.remove();
    if(!ok){ const l=document.createElement('span'); l.className='lock'; l.textContent=s.price?'🍪 '+s.price:s.unlock+' pts'; b.append(l); }
  });
}
function renderMotifs(){
  el('motifRow').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(CFG.MOTIF===b.dataset.id)));
}
// (re)builds the world grid — called at init and again whenever a new one is discovered
function renderWorlds(){
  const grid=el('worldGrid');
  grid.innerHTML='';
  const list=[...HOME_WORLDS, ...TRANSFORM_IDS.filter(isWorldUnlocked).map(id=>({id,name:TRANSFORMS[id].name}))];
  list.forEach(wDef=>{
    const b=document.createElement('button');
    b.className='skin-btn'; b.type='button'; b.dataset.id=wDef.id;
    b.append(Object.assign(document.createElement('span'),{textContent:wDef.name}));
    b.setAttribute('aria-pressed',String(CFG.HOME_WORLD===wDef.id));
    b.onclick=e=>{ e.stopPropagation(); setWorld(wDef.id); };
    grid.append(b);
  });
}
function buildSkinsUI(){
  const grid=el('skinGrid');
  PICKABLE_SKINS.forEach(s=>{
    const b=document.createElement('button');
    b.className='skin-btn'; b.type='button'; b.dataset.id=s.id;
    b.append(Object.assign(document.createElement('span'),{textContent:s.name}));
    b.onclick=e=>{ e.stopPropagation(); setSkin(s.id); };
    grid.append(b);
  });
  const row=el('motifRow');
  MOTIFS.forEach(m=>{
    const b=document.createElement('button');
    b.type='button'; b.textContent=m.name; b.dataset.id=m.id;
    b.onclick=e=>{ e.stopPropagation(); setMotif(m.id); };
    row.append(b);
  });
  renderWorlds(); renderSkins(); renderMotifs();
}
/* ═══════ looks: complete presets (plan 4.3). A look is a theme + world + skin + motif picked together; the Advanced
   panel still mixes them one by one. To add one (e.g. a 4.5d transformation reward), append an entry: `need()` returns
   a short label while it is locked ('' / absent = open), and its tile shows that label and cannot be picked. The
   chosen look is not stored on its own: it is the four saved settings, so `currentLook()` finds the preset they match
   (none = the player mixed the player's own, no tile lit). */
const LOOKS=[
  {id:'classic', name:'Classic',      theme:'classic',  world:'night',   style:'jewel',  motif:'none'},   // (rebrand) the default: gems, as on the icon (it was Blocks until 2026-11; a saved Blocks pick stays, with no tile lit)
  {id:'night',   name:'Night Jewels', theme:'night',    world:'ocean',   style:'jewel',  motif:'none'},
  {id:'cotton',  name:'Cotton Candy', theme:'cotton',   world:'blossom', style:'clay',   motif:'heart'},
  {id:'mint',    name:'Mint Garden',  theme:'mint',     world:'forest',  style:'blocks', motif:'none'},
  {id:'neon',    name:'Neon',         theme:'night',    world:'neon',    style:'neon',   motif:'none',
    need:()=>isUnlocked('neon')?'':SKINS.find(s=>s.id==='neon').unlock+' pts'},
  // the earned transformation looks (4.5d): locked with the achievement that opens them
  ...['rainbow','volcano','starfield','goldvault'].map(id=>({id,name:TRANSFORMS[id].name,theme:'night',world:id,style:id,motif:'none',
    need:()=>isUnlocked(id)?'':ACHIEVE[id]}))
];
const lookLocked=l=>l.need?l.need():'';
function currentLook(){
  return LOOKS.find(l=>l.theme===CFG.THEME && l.world===CFG.HOME_WORLD && l.style===CFG.STYLE && l.motif===CFG.MOTIF)||null;
}
function setLook(id){
  const l=LOOKS.find(x=>x.id===id); if(!l || lookLocked(l)) return;
  CFG.THEME=l.theme; CFG.STYLE=l.style; CFG.MOTIF=l.motif; CFG.HOME_WORLD=l.world;
  applyTheme();
  if(!transform){                                  // mid-transformation the skin and world apply when it ends
    curSkin=l.style; buildCache();
  }
  syncHomeSky();
  renderLooks(); renderThemes(); renderWorlds(); renderSkins(); renderMotifs(); saveSkinSave();
}
function lookPreview(cv,l){            // a little board in the look's own sky, panel and tiles ((iPad) Settings is zoomed by U: U times the pixels)
  const S=Math.round(96*U*Math.min(2,dpr||1)); cv.width=cv.height=S; const x=cv.getContext('2d');
  const t=THEMES.find(h=>h.id===l.theme)||THEMES[0], w=worldDef(l.world);
  const sky=t.light?{top:t.top,bottom:t.bot}:w;
  const g=x.createLinearGradient(0,0,0,S); g.addColorStop(0,sky.top); g.addColorStop(1,sky.bottom);
  x.fillStyle=g; x.fillRect(0,0,S,S);
  const m=S*.12, bw=S-m*2, n=5, c=bw/n;
  x.fillStyle=t.light?t.panel:'rgba(0,0,0,.34)'; roundPath(x,m,m,bw,bw,S*.07); x.fill();
  const skin=SKINS.find(k=>k.id===l.style)||SKINS[0], tiles=GEMS.slice(0,6).map(gm=>{
    const tc=skin.render(c,gm); if(l.motif!=='none') stampMotif(tc,c,l.motif,skin.motifAt); return tc; });
  const pat=[[0,0,1,1,0],[0,2,2,1,0],[3,2,0,0,4],[3,0,0,4,4],[5,5,5,0,0]];
  pat.forEach((row,r)=>row.forEach((k,col)=>{
    if(!k && (r+col)%2===0) return;                            // empty cells stay slots
    if(!k){ x.fillStyle=t.light?t.slot:'rgba(255,255,255,.055)'; roundPath(x,m+col*c+1,m+r*c+1,c-2,c-2,c*.1); x.fill(); return; }
    x.drawImage(tiles[k%6],m+col*c,m+r*c,c,c);
  }));
}
function renderLooks(){
  const grid=el('lookGrid'), cur=currentLook();
  if(!grid.children.length) for(const l of LOOKS){
    const b=document.createElement('button'); b.type='button'; b.className='look-btn'; b.dataset.id=l.id;
    const cv=document.createElement('canvas'); b.append(cv, Object.assign(document.createElement('span'),{textContent:l.name}));
    b.onclick=e=>{ e.stopPropagation(); setLook(l.id); };
    grid.append(b); lookPreview(cv,l);
  }
  grid.querySelectorAll('button').forEach(b=>{
    const l=LOOKS.find(x=>x.id===b.dataset.id), lock=lookLocked(l);
    b.disabled=!!lock; b.setAttribute('aria-pressed',String(cur===l));
    let s=b.querySelector('.lock'); if(s) s.remove();
    if(lock){ s=document.createElement('span'); s.className='lock'; s.textContent='🔒 '+lock; b.append(s); }
  });
}
/* ═══════ the player's Settings: look + sound, saved as the player's defaults.
   (The admin panel — tuning, testing — opens from its footer in dev mode.) */
const SOUND_STYLES=[['original','Original'],['strings','Strings'],['steel','Steel drum'],['bells','Bells']];
const DRAG_GAINS=[[1,'Normal'],[1.5,'Fast'],[2,'Faster'],[2.5,'Fastest']];   // Settings > Drag speed: CFG.DRAG_GAIN, how far the piece goes for the finger's move
function renderThemes(){
  el('themeGrid').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(CFG.THEME===b.dataset.id)));
}
function renderSndSet(){
  el('sndSetRow').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(CFG.SND_SET===b.dataset.id)));
}
function renderFxPicks(){                             // Settings > Look: Clear effect and Glints while dragging
  el('clearPick').value=CFG.CLEAR_STYLE==='crumble'?'crumble':'squash';   // 'burst' (Admin only) shows as Classic
  el('glintTog').hidden=!('FX_ANTICIPATION' in CFG); el('glintOn').checked=!!CFG.FX_ANTICIPATION;
  el('fireOn').checked=!!CFG.FX_COMBO_FIRE;
  el('pcOn').checked=!!CFG.FX_PIECE_COLOR_CLEAR;
  el('hapTog').hidden=!Native.on(); el('hapOn').checked=!!CFG.HAPTICS;
  el('chaseOn').checked=!!CFG.FX_CHASE;
  el('mascotOn').checked=!!CFG.FX_MASCOT;
  el('avaOn').checked=!!CFG.AVALANCHE; el('loneOn').checked=!!CFG.LONELY; el('goldOn').checked=!!CFG.SPECIALS.golden; el('talkOn').checked=!!CFG.FX_CRUMB_TALK; el('dareOn').checked=!!CFG.DARES;
  el('toyOn').checked=!!CFG.FX_CRUMB_TOY; el('tiltOn').checked=!!CFG.TILT;
  el('tlOn').checked=!!CFG.FX_TIMELAPSE; el('homeOn').checked=!!CFG.HOME_SIMPLE;
  renderDragPick();
}
function renderDragPick(){                            // greyed with Classic drag on: the piece sits at the finger there, so there is no speed to choose
  const off=CFG.FEEL_PRESET==='A', pick=el('dragPick'), g=CFG.DRAG_GAIN;
  let own=pick.querySelector('[data-own]');                  // a speed from the fine slider that is not one of the four gets its own line in the list
  if(DRAG_GAINS.some(d=>d[0]===g)){ if(own) own.remove(); }
  else{ if(!own){ own=document.createElement('option'); own.dataset.own='1'; pick.append(own); } own.value=String(g); own.textContent='Custom '+g.toFixed(1)+'x'; }
  pick.value=String(g); pick.disabled=off; el('dragTog').classList.toggle('dim',off);
  el('dragFine').value=String(g); el('dragFine').disabled=off; el('dragFineVal').textContent=g.toFixed(1)+'x'; el('dragFineTog').classList.toggle('dim',off);
}
function renderMusicPick(){
  const cur=CFG.MUSIC?CFG.MUSIC_PICK:'off';
  el('musicPick').value=cur;
}
function buildSettingsUI(){
  const make=(label,id,fn)=>{ const b=document.createElement('button'); b.type='button'; b.dataset.id=id;
    b.textContent=label; b.onclick=e=>{ e.stopPropagation(); fn(id); }; return b; };
  for(const t of THEMES) el('themeGrid').append(Object.assign(make(t.name,t.id,id=>{
    CFG.THEME=id; applyTheme(); renderThemes(); renderLooks(); saveSkinSave(); }),{className:'skin-btn'}));
  for(const [id,label] of SOUND_STYLES) el('sndSetRow').append(make(label,id,v=>{
    CFG.SND_SET=v; renderSndSet(); saveSkinSave(); ac(); setTimeout(()=>Sfx.clear(1,0,1),60); }));   // a quick taste of the style
  el('sndOn').onchange=()=>setMuted(!el('sndOn').checked);
  for(const [id,label] of MUSIC_PICKS) el('musicPick').append(Object.assign(document.createElement('option'),{value:id,textContent:label}));
  el('musicPick').onchange=()=>{ const v=el('musicPick').value; if(v!=='off') ac(); musicSetPick(v); renderMusicPick(); saveSkinSave(); };   // Off is the music switch
  el('clearPick').onchange=()=>{ CFG.CLEAR_STYLE=el('clearPick').value; saveSkinSave(); };     // takes effect from the next clear, mid-run too
  el('glintOn').onchange=()=>{ CFG.FX_ANTICIPATION=el('glintOn').checked; saveSkinSave(); };
  el('hapOn').onchange=()=>{ CFG.HAPTICS=el('hapOn').checked; saveSkinSave(); if(CFG.HAPTICS) haptic('clear',2,0); else hapStop(); };   // a taste when switched on: a 2-line clear's pulses
  el('pcOn').onchange=()=>{ CFG.FX_PIECE_COLOR_CLEAR=el('pcOn').checked; saveSkinSave(); };   // (D) from the next clear
  el('fireOn').onchange=()=>{ CFG.FX_COMBO_FIRE=el('fireOn').checked; saveSkinSave(); };   // (7.5d) off mid-streak: the flames fade
  el('chaseOn').onchange=()=>{ CFG.FX_CHASE=el('chaseOn').checked; saveSkinSave(); chaseSync(); };   // (7.5e) the marker shows or hides at once
  el('mascotOn').onchange=()=>{ CFG.FX_MASCOT=el('mascotOn').checked; saveSkinSave(); };   // (7.5f) the crumb shows or hides on the next frame
  el('avaOn').onchange=()=>{ CFG.AVALANCHE=el('avaOn').checked; saveSkinSave(); };   // (Avalanche) from the next clear
  el('loneOn').onchange=()=>{ CFG.LONELY=el('loneOn').checked; saveSkinSave(); };   // (lonely) from the next clear
  el('goldOn').onchange=()=>{ CFG.SPECIALS.golden=el('goldOn').checked; if(!CFG.SPECIALS.golden) goldenNext=false; saveSkinSave(); };   // off: no new golden hand is dealt (a queued one is dropped); one already in the tray plays out and pays as usual
  el('talkOn').onchange=()=>{ CFG.FX_CRUMB_TALK=el('talkOn').checked; saveSkinSave(); };   // (talk) off: the bubble goes on the next frame
  el('dareOn').onchange=()=>{ CFG.DARES=el('dareOn').checked; saveSkinSave(); };   // (dares) off: the chip goes on the next frame; back on, the run's dare carries on
  el('toyOn').onchange=()=>{ CFG.FX_CRUMB_TOY=el('toyOn').checked; saveSkinSave(); };   // (toy) off: it goes back to its corner on the next frame
  for(const [v,label] of DRAG_GAINS) el('dragPick').append(Object.assign(document.createElement('option'),{value:String(v),textContent:label}));
  el('dragPick').onchange=()=>{ CFG.DRAG_GAIN=+el('dragPick').value; saveSkinSave(); renderDragPick(); };   // from the next pickup
  el('dragFine').oninput=()=>{ CFG.DRAG_GAIN=Math.round(+el('dragFine').value*10)/10; saveSkinSave(); renderDragPick(); };   // (Advanced) any speed from 1 to 3 by tenths, to find the right one
  el('classicOn').onchange=()=>{ setFeel(el('classicOn').checked?'A':'B'); saveSkinSave(); renderDragPick(); };   // from the next pickup (Settings is open, so no piece is held)
  el('tiltOn').onchange=()=>{ CFG.TILT=el('tiltOn').checked; tiltPicked=true; saveSkinSave(); if(CFG.TILT) toyAskTilt(true); else toyTiltStop(); };   // (toy) explicit choice saved; the switch is a tap, so iOS may ask for motion here; off stops listening
  el('tlOn').onchange=()=>{ CFG.FX_TIMELAPSE=el('tlOn').checked; saveSkinSave(); };   // (7.5g) from the next drop; on mid-run, it starts from there
  el('homeOn').onchange=()=>homeSwitch(el('homeOn').checked);   // (simple home) the home card under Settings changes at once
  el('journeyOn').onchange=()=>{ CFG.JOURNEY_SKY=el('journeyOn').checked; saveSkinSave(); syncHomeSky(); };   // (7.5b)
  renderThemes(); renderSndSet(); el('sndOn').checked=!muted; renderMusicPick(); el('journeyOn').checked=CFG.JOURNEY_SKY; renderFxPicks();
}
function openSettings(){
  if(newLook){ newLook=false; syncLookDot(); saveSkinSave(); }
  endPending('pause');                                // a press queued behind a deal or an Avalanche is dropped: it must not pick a piece up once Settings closes
  if(state==='play'){ paused=true; hapSelect('end'); drag=null; shake=0; hesVoid(); }           // the game waits while Settings is open
  renderLooks(); renderThemes(); renderWorlds(); renderSkins(); renderMotifs(); renderSndSet(); el('sndOn').checked=!muted; renderMusicPick(); el('journeyOn').checked=CFG.JOURNEY_SKY; renderFxPicks();
  el('classicOn').checked=CFG.FEEL_PRESET==='A';
  el('setPanel').hidden=false;
  if(el('feelLab')) renderFeelLab();
  setMore();
}
// (small phone) a list that runs past the screen fades at its bottom edge until it is scrolled to the end
function setMore(){ const l=el('setList'); l.classList.toggle('more',!el('setPanel').hidden&&l.scrollHeight-l.scrollTop-l.clientHeight>2); }
el('setList').addEventListener('scroll',setMore,{passive:true}); el('advLook').addEventListener('toggle',setMore); addEventListener('resize',setMore);
el('setBtn').onclick=e=>{ e.stopPropagation(); openSettings(); };
el('startSettings').onclick=e=>{ e.stopPropagation(); openSettings(); };
el('setDone').onclick=e=>{ e.stopPropagation(); el('setPanel').hidden=true; if(!overlayOpen()) paused=false; };   // opened over the mode menu, the game still waits
// Settings > Privacy Policy: a card over Settings with the policy's own text (works offline; the game stays paused behind Settings)
el('privBtn').onclick=e=>{ e.stopPropagation(); el('privText').scrollTop=0; el('privCard').hidden=false; };
el('privBack').onclick=e=>{ e.stopPropagation(); el('privCard').hidden=true; };
// The hesitation log (plan 3.4) for the developer on the player's phone, where the home-screen app has no URL bar for ?dev: five quick
// taps on the note at the bottom of Settings turn it into the log's medians. Nothing changes for the player's otherwise.
let hesTaps=[], labTaps=[];
el('setNote').onclick=e=>{
  e.stopPropagation();
  const now=performance.now(); hesTaps=hesTaps.filter(t=>now-t<3000); hesTaps.push(now);
  labTaps=labTaps.filter(t=>now-t<8000); labTaps.push(now);
  if(labTaps.length>=15){                             // fifteen quick taps: the test panel and the drag log, on or off for this phone, from the next start
    labTaps=[]; hesTaps=[]; const on=!CFG.FEEL_LAB;
    try{ on?localStorage.setItem('crumble.feellab','1'):localStorage.removeItem('crumble.feellab'); }catch(err){}
    el('setNote').textContent=on?'Test panel on. Restarting…':'Test panel off. Restarting…';
    setTimeout(()=>location.reload(),700); return;
  }
  if(hesTaps.length<5) return;
  hesTaps=[]; const h=hesSummary(), sec=ms=>(ms/1000).toFixed(1)+'s';
  const d=dragPerf();                                 // (speed) how smoothly a held piece was drawn on this phone
  el('setNote').textContent=(h.n?`Last ${h.n} trays (${h.total} kept): first pickup ${sec(h.pick)}, pickup to drop ${sec(h.place)}, first drop clears ${h.clr}%`:'No hesitation samples yet')
    +(d?` · Drag: ${d.fps} fps, ${d.late}% late frames, worst ${d.worst} ms (${d.n} frames)`:'');
  if(CFG.FEEL_LAB) toggleFeelLab();
};
// Feel build 1 (CFG.FEEL_LAB, test builds only): the same five taps also show, or hide again, a small panel under the note.
// "Feel 1 / 2" switches between the two drags without naming them (1 is A, the drag as it was; 2 is B, the new one: the key
// is printed in the panel), "Ghost 1 / 2" switches the landing ghost, and the drag log can be read and copied out.
function feelStats(p){
  const D=dlog.buf.filter(e=>e.type==='d'&&e.p===p), n=D.length, k=v=>D.filter(e=>e.kind===v).length;
  if(!n) return `${p}: no drags yet`;
  const C=D.filter(e=>e.kind==='commit'), aimed=C.length+k('return'), pct=(a,b)=>b?Math.round(a*100/b)+'%':'-';
  const mean=f=>C.length?(C.reduce((a,e)=>a+e[f],0)/C.length).toFixed(2):'-', f1=D.map(e=>e.f1Ms).filter(v=>v>=0).sort((a,b)=>a-b);
  return `${p}: ${n} drags (${C.length} placed, ${k('return')} returned, ${k('cancel')} cancelled, ${k('tap')} taps) · returned ${pct(k('return'),aimed)} of aimed`
    +` · slot under 60 ms old ${pct(C.filter(e=>e.age<60).length,C.length)} · ghost differed ${pct(C.filter(e=>String(e.dSlot)!==String(e.cSlot)).length,C.length)}`
    +` · mean dr ${mean('dr')} dc ${mean('dc')} · line nearby ${C.filter(e=>e.altClr).length} · near miss ${D.filter(e=>e.nearRet).length}`
    +` · queued ${D.filter(e=>e.q).length} · first frame ${f1.length?f1[f1.length>>1]+' ms':'-'}`;
}
// (top tier) The drag-speed test: the same log split by gain, so a few games at Fast and a few at Faster say which one the
// player's hands are quicker and surer with. Per gain: drags, median ms from touch to drop, pieces sent home (aimed but no slot), and
// drops whose landing differed from the ghost last drawn. Faster with more misses loses.
function gainStats(){
  const D=dlog.buf.filter(e=>e.type==='d'&&e.p==='B'&&e.gn), by={};
  for(const e of D) (by[e.gn]||(by[e.gn]=[])).push(e);
  const pct=(a,b)=>b?Math.round(a*100/b)+'%':'-', med=a=>{ a=a.slice().sort((x,y)=>x-y); return a.length?a[a.length>>1]:'-'; };
  const rows=Object.keys(by).sort().map(g=>{ const A=by[g], C=A.filter(e=>e.kind==='commit'), R=A.filter(e=>e.kind==='return');
    return `${g}x: ${A.length} drags · median ${med(C.map(e=>e.ms))} ms · sent home ${pct(R.length,C.length+R.length)} · ghost differed ${pct(C.filter(e=>String(e.dSlot)!==String(e.cSlot)).length,C.length)}`; });
  return rows.length?'Drag speed test\n'+rows.join('\n'):'Drag speed test: no drags with the new drag yet';
}
function renderFeelLab(){
  const box=el('feelLab'); if(!box) return;
  dragLogSave();                                      // the panel is open, no piece is held: a safe moment to write the log down
  const feel=CFG.FEEL_PRESET==='B'?2:1, ghost=CFG.GHOST_STYLE==='matte'?2:1, d=dragPerf();
  const last=dlog.buf[dlog.buf.length-1], lost=dlog.buf.filter(e=>e.type==='q').length;
  box.textContent='';
  const row=(label,cur,pick)=>{
    const r=document.createElement('div'); r.style.cssText='display:flex;gap:8px;align-items:center;justify-content:center';
    const t=document.createElement('span'); t.textContent=label; r.append(t);
    for(const v of [1,2]){
      const b=document.createElement('button'); b.type='button'; b.className='ghost'; b.textContent=String(v); b.dataset.v=v; b.id='feel'+label+v;
      b.setAttribute('aria-pressed',String(v===cur)); b.style.cssText='min-width:52px;'+(v===cur?'outline:2px solid currentColor;':'opacity:.55;');
      b.onclick=e=>{ e.stopPropagation(); pick(v); renderFeelLab(); };
      r.append(b);
    }
    box.append(r);
  };
  row('Feel',feel,v=>{ setFeel(v===2?'B':'A'); el('classicOn').checked=CFG.FEEL_PRESET==='A'; renderDragPick(); saveSkinSave(); });   // the same saved choice as Settings > Classic drag
  row('Ghost',ghost,v=>{ CFG.GHOST_STYLE=v===2?'matte':'gem'; try{ localStorage.setItem('crumble.ghost',CFG.GHOST_STYLE); }catch(e){} });
  const out=document.createElement('p'); out.id='feelOut'; out.style.cssText='margin:0;font-size:11px;line-height:1.35;opacity:.8;white-space:pre-wrap;text-align:left';
  out.textContent=`Key: Feel 1 = A (the drag as it was), Feel 2 = B (the new drag). Ghost 1 = gem, Ghost 2 = matte.\n`
    +`Now: Feel ${feel} (${CFG.FEEL_PRESET}), Ghost ${ghost} (${CFG.GHOST_STYLE}).\n`
    +`Log: ${dlog.buf.length} of ${DLOG_MAX} entries, ${lost} queued presses dropped.\n${feelStats('A')}\n${feelStats('B')}\n${gainStats()}\n`
    +(last?'Last: '+(last.type==='q'?`queued press (${last.why}) ended ${last.out} after ${last.qMs} ms`
      :`${last.p} ${last.kind}${last.cSlot?' at row '+last.cSlot[0]+' col '+last.cSlot[1]:''}, ${last.ms} ms, ${last.dist} cells${last.q?', queued '+last.qMs+' ms ('+last.q+')':''}`)+'\n':'')
    +(d?`Frames while dragging: ${d.fps} fps, ${d.late}% late, worst ${d.worst} ms (${d.n} frames)`:'No drag frames yet');
  const cp=document.createElement('button'); cp.type='button'; cp.className='ghost'; cp.id='feelCopy'; cp.textContent='Copy drag log';
  cp.onclick=e=>{ e.stopPropagation(); copyTextBox(dragLogExport(),'DRAG LOG'); };
  box.append(out,cp);
}
function toggleFeelLab(){
  const old=el('feelLab'); if(old){ old.remove(); return; }
  const box=document.createElement('div'); box.id='feelLab'; box.style.cssText='display:flex;flex-direction:column;gap:8px;align-items:center;width:100%';
  box.onclick=e=>e.stopPropagation();
  (el('setNote').closest('.setfoot')||el('setNote')).after(box); renderFeelLab();   // below the Settings footer row, wherever the note sits
}
el('startBtn').onclick=e=>{e.stopPropagation();ac();homeCrumble();mode='endless';lvl=null;saveMode();start();};   // (8.3) the logo crumbles as the game starts
el('againBtn').onclick=e=>{e.stopPropagation();el('overCard').hidden=true;start();};
el('gcOverBtn').onclick=el('gcSetBtn').onclick=e=>{e.stopPropagation();gcShow();};   // (1.1 F) Game Center's dashboard
el('reviveBtn').onclick=e=>{e.stopPropagation();rescue();};
