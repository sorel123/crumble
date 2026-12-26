// Crumble — Crumb's closet: hats (and glasses, and a cape) for the crumb, bought with dare cookies or earned by feats.
// Plain script, loaded in order by index.html (after goals.js); shares globals with the other js/ files.
/* The dares (js/dares.js) pay cookies into a jar; this is what they buy. Three slots, one item worn in each: head, face,
   neck. Most items have a cookie price (cheap first, so the player's first cookies buy something); some cannot be bought and come
   from a feat the game already records (a 7-day dare streak, the Space dare, 10 board sweeps...). Nothing is ever for sale
   for money.
   (gift) Four holiday items cannot be bought either: each has a `season` (a window of month/day, both ends in it, which may
   wrap the new year) and comes in the first daily present opened inside it (js/gift.js). Once owned it is worn all year.
   Out of season its tile says the month it is back; with CFG.GIFT off the ones not owned are not shown.
   (weekly hat) Eight head items have a `week` (0..7): each is for sale for one week in eight, Monday 00:00 to Sunday, device time
   (weekHat). The one on the shelf leads the Head row with the days it has left; the others are not shown and cannot be bought.
   A bought one is the player's for good. With CFG.WEEK_HAT off the ones not owned do not exist.
   Drawing: each item is one or two small SVG groups put into the crumb's own SVG (closetDress): `back` goes in first (under
   the body: a cape), `front` goes in just before the brow-wipe arm (over the face). So an item inherits every transform the
   crumb has: its moods, blink and breath, the toy's spin, the cannonball's swell, the faint. One function dresses every
   crumb on screen (the board mascot, the menu's crumb, the closet's big crumb and the tiles' little ones).
   Spending: cookies in `crumble.dares` merge across devices by max, so they are never lowered. The closet keeps its own
   `spent`, and the player can spend `cookies - spent`.
   (gem looks) The last section, Gems, puts on (and sells) the looks of the board's gems: closetGems, below.
   Saved: `crumble.closet` = {v:1, own:[ids bought, and holiday items given], on:{head,face,neck}, spent, ot: when the outfit last changed (ms; for
   the iCloud merge), seen:[ids the player has seen on offer: the dot],
   wk: the week whose hat the player has seen}. Feat items are never stored as owned: they are worn while
   the feat holds, which (stats only grow) is for good. Validated on load; unknown ids are dropped.
   The dot: on the Goals tiles and the closet button while something is newly within reach (an item the player can now afford, or
   a feat item just earned) that the player has not seen in the closet yet, or this week's hat has not been looked at (weekNew). A feat earned mid-run gets one quiet line from the crumb. */
const CLOSET_STORE='crumble.closet';
const CLOSET_SLOTS=['head','face','neck'];
const CL_OL='stroke="#3B2414" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"';   // the items' outline: a touch darker than the crumb's
const CL_HALO=d=>`<path d="${d}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="3.4" stroke-linejoin="round"/>`;   // a light rim under a dark item, so it reads on a night sky
// (gift) a five-petal flower for the flower crown, and a five-point star (r out, q in) for the star glasses and the medal
const CL_FLOWER=(x,y,c)=>{ let p=''; for(let i=0;i<5;i++){ const a=(i*72-90)*Math.PI/180; p+=`<circle cx="${(x+Math.cos(a)*2.3).toFixed(2)}" cy="${(y+Math.sin(a)*2.3).toFixed(2)}" r="1.75"/>`; }
  return `<g fill="${c}" stroke="#3B2414" stroke-width="1.9">${p}</g><g fill="${c}">${p}</g><circle cx="${x}" cy="${y}" r="1.5" fill="#FFD34D" stroke="#B9770E" stroke-width=".5"/>`; };
const CL_STAR=(x,y,r,q)=>{ let d=''; for(let i=0;i<10;i++){ const a=(i*36-90)*Math.PI/180, k=i%2?q:r; d+=(i?'L':'M')+(x+Math.cos(a)*k).toFixed(2)+' '+(y+Math.sin(a)*k).toFixed(2); } return d+'z'; };
const CL_HEART=(x,y,k)=>`M${x} ${y+5.2*k}C${x-3*k} ${y+2.6*k} ${x-6*k} ${y+.4*k} ${x-6*k} ${y-2.2*k}C${x-6*k} ${y-5.6*k} ${x-1.4*k} ${y-6*k} ${x} ${y-2.8*k}C${x+1.4*k} ${y-6*k} ${x+6*k} ${y-5.6*k} ${x+6*k} ${y-2.2*k}C${x+6*k} ${y+.4*k} ${x+3*k} ${y+2.6*k} ${x} ${y+5.2*k}z`;
const CLOSET=[
  // ── head ──
  {id:'party', slot:'head', name:'Party hat', price:2, front:
    `<path d="M16.6 9.6 27.2-7.4 30 7.6z" fill="#FF5FA2" ${CL_OL}/><path d="M20.4 3.6l7.4 1.2M23.8-1.8l4.4.8" fill="none" stroke="#FFE066" stroke-width="2.2" stroke-linecap="round"/>`+
    `<path d="M16.6 9.6 27.2-7.4 30 7.6z" fill="none" ${CL_OL}/><circle cx="27.2" cy="-7.6" r="2.6" fill="#7FE3FF" ${CL_OL}/>`},
  {id:'beanie', slot:'head', name:'Beanie', price:5, front:
    `<path d="M11.4 13.4C11 4.6 17 .4 24.4.4s13.4 3.6 13.2 11.6z" fill="#3FB6A8" ${CL_OL}/>`+
    `<path d="M19 2.2l-.6 7.8M24.4 1v8.8M29.8 1.8l.4 8.4" fill="none" stroke="#2A8C80" stroke-width="1.1" stroke-linecap="round"/>`+
    `<path d="M10.6 14.4c-.6-2.2-.2-3.8.6-4.8 8.4-1.4 18-1.8 26.6-.2.8 1 1 2.8.4 4.6-9.2-1.2-18.6-1-27.6.4z" fill="#2E8F84" ${CL_OL}/>`+
    `<circle cx="24.6" cy="-.4" r="2.9" fill="#F4F1EA" ${CL_OL}/>`},
  {id:'cowboy', slot:'head', name:'Cowboy hat', price:10, front:
    `<path d="M15.2 8.4C14.6 3.4 15.4-.8 18.6-1.4c2.4-.4 3.4 1.6 5.6 1.4 2.2-.2 3.4-2 5.6-1.4 3 .8 3.6 5 3 9.6z" fill="#C98B4A" ${CL_OL}/>`+
    `<path d="M15.4 6.2c5.8-1 11.6-1.2 17.4-.4l-.1 2.3c-5.8-.8-11.4-.6-17.2.4z" fill="#7A4524"/>`+
    `<path d="M4.4 6.6c2 2.4 5 3.6 9.4 3.4 7-.6 13.8-.8 20.4-.2 4.4.4 7.6-.6 9.6-3.4-.2 3.6-3.4 6.6-9 6.6-7.4-.8-14.4-.6-21 .2-5.4.4-9-2.6-9.4-6.6z" fill="#B57638" ${CL_OL}/>`},
  {id:'top', slot:'head', name:'Top hat', feat:{how:'30 Adventure stars', val:()=>advStars(), need:30}, front:
    CL_HALO('M16.6 7.8 17.4-8.6h13.4l.8 16.4zM11.4 9.2c0-1.8 5.6-2.6 12.6-2.6s12.6.8 12.6 2.6-5.6 2.4-12.6 2.4-12.6-.6-12.6-2.4z')+
    `<path d="M16.6 7.8 17.4-8.6h13.4l.8 16.4z" fill="#2D2A3A" ${CL_OL}/><path d="M17 2.6h14.2l.2 3.4H16.8z" fill="#E0454B"/>`+
    `<path d="M19.4-6.6l-.4 8" fill="none" stroke="#6B6585" stroke-width="1.3" stroke-linecap="round"/>`+
    `<path d="M11.4 9.2c0-1.8 5.6-2.6 12.6-2.6s12.6.8 12.6 2.6-5.6 2.4-12.6 2.4-12.6-.6-12.6-2.4z" fill="#2D2A3A" ${CL_OL}/>`},
  {id:'chef', slot:'head', name:"Chef's hat", price:12, front:
    `<path d="M15.6 9.8 15.2 2.4h17.8l-.4 7.4c-5.8-.8-11.8-.8-17 0z" fill="#FFFFFF" ${CL_OL}/>`+
    `<path d="M15.4 3C11.4 2.6 10 -2 12.8-4.4c1.8-1.6 4.4-1.2 5.6 0 .6-3.4 3.4-5.2 6.2-4.8 2.8.4 4.6 2.6 4.6 4.6 1.6-1.4 4.4-1.4 5.8.4 2.2 2.8.6 7.2-3.2 7.2z" fill="#FFFFFF" ${CL_OL}/>`+
    `<path d="M20.4 3.6v4.8M24.2 3.4v5M28 3.6v4.8" fill="none" stroke="#C9C3B8" stroke-width="1" stroke-linecap="round"/>`},
  {id:'pirate', slot:'head', name:'Pirate hat', feat:{how:'Win a cannonball dare', val:()=>(dare.st.won.cannon8|0)+(dare.st.won.cannon15|0), need:1}, front:
    CL_HALO('M5.8 11.2C7.4 6 9.6 3.4 12.8 3C14.8-3 19.4-5.6 24.2-5.6S33.6-3 35.6 3c3.2.4 5.4 3 7 8.2C37 8.8 30.8 7.8 24.2 7.8S11.4 8.8 5.8 11.2z')+`<path d="M5.8 11.2C7.4 6 9.6 3.4 12.8 3C14.8-3 19.4-5.6 24.2-5.6S33.6-3 35.6 3c3.2.4 5.4 3 7 8.2C37 8.8 30.8 7.8 24.2 7.8S11.4 8.8 5.8 11.2z" fill="#26222E" ${CL_OL}/>`+
    `<path d="M8.2 9.4C13.2 7.2 18.6 6.2 24.2 6.2s11 1 16 3.2" fill="none" stroke="#E8B84A" stroke-width="1.6" stroke-linecap="round"/>`+
    `<path d="M20.6 3.6l7.2 2.6M27.8 3.6l-7.2 2.6" stroke="#F4F1EA" stroke-width="1.3" stroke-linecap="round"/>`+
    `<circle cx="24.2" cy="0" r="3" fill="#F4F1EA"/><rect x="22.6" y="1.8" width="3.2" height="2" rx=".6" fill="#F4F1EA"/>`+
    `<circle cx="23" cy="-.1" r=".85" fill="#26222E"/><circle cx="25.4" cy="-.1" r=".85" fill="#26222E"/>`},
  {id:'hard', slot:'head', name:'Hard hat', feat:{how:'Win the Avalanche dare', val:()=>dare.st.won.ava|0, need:1}, front:
    `<path d="M13 8.8c0-6.6 4.8-10.4 11-10.4s11 3.8 11 10.4z" fill="#FFC93C" ${CL_OL}/>`+
    `<path d="M21.6-1.2c-.4 3.2-.4 6.4 0 9.6h4.8c.4-3.2.4-6.4 0-9.6z" fill="#F2A900" ${CL_OL}/>`+
    `<path d="M9.4 9.4c0-1.6 6.6-2 14.6-2s14.8.4 14.8 2c0 1.4-6.8 1.8-14.8 1.8s-14.6-.4-14.6-1.8z" fill="#FFC93C" ${CL_OL}/>`},
  {id:'crown', slot:'head', name:'Crown', feat:{how:'Beat a dare 7 days in a row', val:()=>dare.st.days.best, need:7}, front:
    `<g transform="translate(24 9.4) scale(1.18) translate(-24 -9.4)"><path d="M15.4 9.4 14 -.6l5 4.2 5-6.4 5 6.4 5-4.2-1.4 10z" fill="#FFD34D" ${CL_OL}/>`+
    `<path d="M15.2 6.4h17.6" fill="none" stroke="#C98E00" stroke-width="1.2"/>`+
    `<circle cx="24" cy="4.6" r="1.6" fill="#E0454B" stroke="#7A1D22" stroke-width=".7"/><circle cx="18.6" cy="5.4" r="1.1" fill="#4FA3FF" stroke="#1D4F8A" stroke-width=".6"/><circle cx="29.4" cy="5.4" r="1.1" fill="#4FA3FF" stroke="#1D4F8A" stroke-width=".6"/>`+
    `<circle cx="14" cy="-.8" r="1.2" fill="#FFF3B0" ${CL_OL}/><circle cx="24" cy="-2.4" r="1.2" fill="#FFF3B0" ${CL_OL}/><circle cx="34" cy="-.8" r="1.2" fill="#FFF3B0" ${CL_OL}/></g>`},
  // (top tier) Daily days: a hat for 3, 7 and 14 different days the Daily was played (not a streak: a missed day loses nothing)
  {id:'sunhat', slot:'head', name:'Sun hat', feat:{how:'Play the Daily on 3 days', val:()=>dailyDays(), need:3}, front:
    `<path d="M15.6 7.6c0-5.6 3.8-8.8 8.4-8.8s8.4 3.2 8.4 8.8z" fill="#F3D27A" ${CL_OL}/>`+
    `<path d="M15.8 5.4c5.4-.8 11-.8 16.4 0l-.2 2.2c-5.4-.8-10.6-.8-16 0z" fill="#E86B8A"/>`+
    `<path d="M4.6 9.2c0-2 8.6-3.2 19.4-3.2s19.4 1.2 19.4 3.2-8.6 3-19.4 3-19.4-1-19.4-3z" fill="#F3D27A" ${CL_OL}/>`},
  {id:'wizard', slot:'head', name:'Wizard hat', feat:{how:'Play the Daily on 7 days', val:()=>dailyDays(), need:7}, front:
    `<path d="M14.4 8.8 25.8-14.6c.8-1.4 2.6-1 2.4.6L33.8 8.8z" fill="#4B3AA8" ${CL_OL}/>`+
    `<path d="M24.6 -2.2l.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" fill="#FFD34D"/>`+
    `<path d="M10.8 9.4c0-1.6 5.8-2.4 13.2-2.4s13.2.8 13.2 2.4-5.8 2.2-13.2 2.2-13.2-.6-13.2-2.2z" fill="#4B3AA8" ${CL_OL}/>`},
  {id:'laurel', slot:'head', name:'Golden laurel', feat:{how:'Play the Daily on 14 days', val:()=>dailyDays(), need:14}, front:
    `<path d="M11.6 9.6c3.4-4.4 7.8-6.4 12.4-6.4s9 2 12.4 6.4" fill="none" stroke="#D9A21E" stroke-width="2.2" stroke-linecap="round"/>`+
    `<g fill="#FFD34D" ${CL_OL}><ellipse cx="13.6" cy="6.4" rx="2.6" ry="1.3" transform="rotate(-40 13.6 6.4)"/><ellipse cx="17.6" cy="3.6" rx="2.6" ry="1.3" transform="rotate(-25 17.6 3.6)"/>`+
    `<ellipse cx="34.4" cy="6.4" rx="2.6" ry="1.3" transform="rotate(40 34.4 6.4)"/><ellipse cx="30.4" cy="3.6" rx="2.6" ry="1.3" transform="rotate(25 30.4 3.6)"/></g>`},
  {id:'space', slot:'head', name:'Space helmet', price:15, front:
    `<path d="M24 1.8v-4.4" stroke="#8A97A8" stroke-width="1.4" stroke-linecap="round"/><circle cx="24" cy="-3.6" r="1.8" fill="#FF6B6B" ${CL_OL}/>`+
    `<circle cx="24" cy="23" r="21.4" fill="rgba(170,225,255,.09)" stroke="#E9F7FF" stroke-width="2.4"/>`+
    `<circle cx="24" cy="23" r="21.4" fill="none" stroke="#3E6E92" stroke-width="1"/>`+
    `<path d="M9.4 14.6C11.6 9 16.4 5 22.4 4.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/><circle cx="8.6" cy="18.6" r="1" fill="#fff" opacity=".85"/>`},
  // (gift) dearer ones, for a jar that keeps filling
  {id:'cat', slot:'head', name:'Cat ears', price:18, front:
    CL_HALO('M12 13.2 10.8-2.6 21.4 7.4zM37 12.6 37.8-2.6 27.4 7z')+
    `<path d="M11.4 14C15 8.4 19.4 6 24.4 6s9.6 2.2 13.2 7.2" fill="none" stroke="#3B2414" stroke-width="3.6" stroke-linecap="round"/><path d="M11.4 14C15 8.4 19.4 6 24.4 6s9.6 2.2 13.2 7.2" fill="none" stroke="#4A4560" stroke-width="1.7" stroke-linecap="round"/>`+
    `<path d="M12 13.2 10.8-2.6 21.4 7.4zM37 12.6 37.8-2.6 27.4 7z" fill="#4A4560" ${CL_OL}/><path d="M13.7 9.6 13 2.2l5 4.6zM35.4 9 35.7 2l-4.9 4.6z" fill="#FF9DB8"/>`},
  {id:'flowers', slot:'head', name:'Flower crown', price:20, front:
    `<path d="M10.8 13.6C14.6 7.4 19.2 5.2 24.4 5.2s9.8 2 13.6 7.8" fill="none" stroke="#3B2414" stroke-width="3.6" stroke-linecap="round"/><path d="M10.8 13.6C14.6 7.4 19.2 5.2 24.4 5.2s9.8 2 13.6 7.8" fill="none" stroke="#4FAE5A" stroke-width="1.8" stroke-linecap="round"/>`+
    CL_FLOWER(11.8,11.4,'#FFFFFF')+CL_FLOWER(37.2,11,'#FFFFFF')+CL_FLOWER(17.4,6.2,'#B79BFF')+CL_FLOWER(31.4,5.8,'#7FD0FF')+CL_FLOWER(24.4,3.8,'#FF7FB0')},
  {id:'propeller', slot:'head', name:'Propeller cap', price:24, front:
    `<path d="M12.4 11.6C12.4 3.6 17.4-.6 24.4-.6s12 4.2 12 12.2z" fill="#FFD34D"/><path d="M12.4 11.6C12.4 3.6 17.4-.6 24.4-.6 20.4 2.6 19 7 19 11.6z" fill="#E8484A"/><path d="M36.4 11.6C36.4 3.6 31.4-.6 24.4-.6c4 3.2 5.4 7.6 5.4 12.2z" fill="#4C7DFF"/>`+
    `<path d="M24.4-.6C20.4 2.6 19 7 19 11.6M24.4-.6c4 3.2 5.4 7.6 5.4 12.2" fill="none" stroke="#3B2414" stroke-width=".9"/><path d="M12.4 11.6C12.4 3.6 17.4-.6 24.4-.6s12 4.2 12 12.2z" fill="none" ${CL_OL}/>`+
    `<path d="M9.4 12.6c.6-2.6 6.8-3.6 15-3.6s14.4 1 15 3.6c.4 1.8-1.6 1.9-3.4 1.5-7.6-1.4-15.6-1.4-23.2 0-1.8.4-3.8.3-3.4-1.5z" fill="#3F9E5F" ${CL_OL}/>`+
    `<path d="M24.4-.8v-4.6" stroke="#3B2414" stroke-width="2.2" stroke-linecap="round"/><path d="M24.4-5.6C20.6-9.4 15.4-9.6 13.2-7.4c2.2 2.8 7.4 3.4 11.2 1.8zM24.4-5.6c3.8 3.4 9 3.4 11.2 1-2.2-2.8-7.4-3-11.2-1z" fill="#5FD38A" ${CL_OL}/><circle cx="24.4" cy="-5.6" r="1.7" fill="#E8484A" ${CL_OL}/>`},
  {id:'phones', slot:'head', name:'Headphones', price:28, front:
    `<path d="M8.6 21C7.6 8.6 14 3 24.4 3s16.8 5.6 15.8 18" fill="none" stroke="#3B2414" stroke-width="5" stroke-linecap="round"/><path d="M8.6 21C7.6 8.6 14 3 24.4 3s16.8 5.6 15.8 18" fill="none" stroke="#F4F1EA" stroke-width="2.6" stroke-linecap="round"/>`+
    `<rect x="4.4" y="17.4" width="7.4" height="11.4" rx="3.4" fill="#FF5F7E" ${CL_OL}/><rect x="37" y="17.4" width="7.4" height="11.4" rx="3.4" fill="#FF5F7E" ${CL_OL}/>`+
    `<path d="M6.8 20.4v3.4M39.4 20.4v3.4" stroke="#FFC2CD" stroke-width="1.5" stroke-linecap="round"/>`},
  {id:'unicorn', slot:'head', name:'Unicorn horn', price:34, front:
    `<path d="M13.4 11.4C10.6 7 10.8 1.8 13 -.8c3.4 1 6 4.4 6.2 8zM35.6 10.8C38.4 6.6 38.2 1.4 36-1c-3.4 1-6 4.4-6.2 7.8z" fill="#FFFFFF" ${CL_OL}/><path d="M14.2 8C13 5.6 13 3.4 13.7 1.9c1.7 1 2.9 2.8 3.2 4.6zM34.8 7.6c1.2-2.4 1.2-4.6.5-6.1-1.7 1-2.9 2.8-3.2 4.6z" fill="#FFB3CB"/>`+
    `<path d="M19.8 7.6 25.4-14.4 29.4 7.4z" fill="#FFE07A" ${CL_OL}/><path d="M20.9 3.6c2.8 1 5.4.6 7.6-1M22.1-1.2c2 .8 3.8.4 5.4-.8M23.4-6c1.2.4 2.2.2 3.2-.6" fill="none" stroke="#E08A2E" stroke-width="1.2" stroke-linecap="round"/>`+
    `<circle cx="17" cy="9.4" r="3" fill="#FF8FC0" ${CL_OL}/><circle cx="32" cy="9" r="3" fill="#8FC7FF" ${CL_OL}/><circle cx="21.8" cy="8" r="3.3" fill="#C49BFF" ${CL_OL}/><circle cx="27.2" cy="7.8" r="3.3" fill="#7FE0C4" ${CL_OL}/>`},
  // (weekly hat) one of these eight is on the shelf each week, Monday to Sunday (`week`: its turn); see weekHat below
  {id:'viking', slot:'head', name:'Viking helmet', price:20, week:0, front:
    ['','translate(48.8 0) scale(-1 1)'].map(t=>`<g transform="${t}"><path d="M14 2.6C10.6 3.4 8.6 1.6 8.8-1.6c.2-3-.8-5.8-3.4-7.8C1.4-5 .8 2 4.2 6.4c2.2 2.8 5.8 3.8 9 3z" fill="#FFF1D6" ${CL_OL}/><path d="M4.6 2.8c1 2.6 3 4.2 5.6 4.6" fill="none" stroke="#D9B98A" stroke-width="1.5" stroke-linecap="round"/></g>`).join('')+
    `<path d="M12 11.8C12-.2 17.2-3.4 24.4-3.4S36.8-.2 36.8 11.8z" fill="#AEBCCB" ${CL_OL}/><path d="M15.6 5.4c.6-3 2.2-5 4.6-6" fill="none" stroke="#EEF4FA" stroke-width="1.8" stroke-linecap="round"/>`+
    `<path d="M22.4-3.2h4l.4 12h-4.8z" fill="#D99A3C" ${CL_OL}/>`+
    `<path d="M10.6 14.2c-.5-2.2-.3-4.2.4-5.6 8.6-1.6 18.2-1.6 26.8 0 .7 1.4.9 3.4.4 5.6-9.2-1.6-18.4-1.6-27.6 0z" fill="#D99A3C" ${CL_OL}/>`+
    `<g fill="#FFE3A0"><circle cx="14.6" cy="10.8" r="1.1"/><circle cx="21" cy="10.1" r="1.1"/><circle cx="27.8" cy="10.1" r="1.1"/><circle cx="34.2" cy="10.8" r="1.1"/></g>`},
  {id:'frog', slot:'head', name:'Frog hat', price:20, week:1, front:
    `<circle cx="16.4" cy="-1.8" r="5.4" fill="#5CC24E" ${CL_OL}/><circle cx="32.4" cy="-1.8" r="5.4" fill="#5CC24E" ${CL_OL}/>`+
    `<path d="M10.4 14.2C8.6 4.6 14.6-1 24.4-1s15.8 5.6 14 15.2c-9.2-2-18.8-2-28 0z" fill="#5CC24E" ${CL_OL}/><path d="M13.4-1.6C15 1 18.6 1.8 21.2.4L27.6.4C30.2 1.8 33.8 1 35.4-1.6L33 4H15.8z" fill="#5CC24E"/>`+
    `<circle cx="16.4" cy="-2.2" r="3.3" fill="#fff" stroke="#3B2414" stroke-width=".8"/><circle cx="32.4" cy="-2.2" r="3.3" fill="#fff" stroke="#3B2414" stroke-width=".8"/><circle cx="17" cy="-1.9" r="1.7" fill="#24150B"/><circle cx="31.8" cy="-1.9" r="1.7" fill="#24150B"/>`+
    `<path d="M17 6.4q7.4 4.6 14.8 0" fill="none" stroke="#2C6B2A" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="14.2" cy="7" rx="1.9" ry="1.3" fill="#FF9DB8"/><ellipse cx="34.6" cy="7" rx="1.9" ry="1.3" fill="#FF9DB8"/>`},
  {id:'cone', slot:'head', name:'Traffic cone', price:20, week:2, front:
    `<path d="M15.6 9.4 21.6-10.2c.5-1.6 5.1-1.6 5.6 0L33.2 9.4c-5.6 1.6-12 1.6-17.6 0z" fill="#FF7A1F" ${CL_OL}/>`+
    `<path d="M20.2-5.6c2.6.9 5.8.9 8.4 0l1.3 4.2c-3.4 1.1-7.6 1.1-11 0zM17.6 2.8c4.2 1.3 9.4 1.3 13.6 0l1.2 4c-5 1.5-11 1.5-16 0z" fill="#FFFFFF"/>`+
    `<path d="M15.6 9.4 21.6-10.2c.5-1.6 5.1-1.6 5.6 0L33.2 9.4" fill="none" ${CL_OL}/>`+
    `<path d="M9.6 13.8c-1 0-1.6-.8-1.3-1.8l.8-3.2c.3-.9.9-1.3 1.8-1.3h4.8c5.4 1.7 12 1.7 17.4 0h4.8c.9 0 1.5.4 1.8 1.3l.8 3.2c.3 1-.3 1.8-1.3 1.8-9.8-1.2-19.8-1.2-29.6 0z" fill="#E85D0C" ${CL_OL}/>`},
  {id:'nest', slot:'head', name:"Bird's nest", price:20, week:3, front:
    `<ellipse cx="14.4" cy="1.4" rx="3.7" ry="4.5" transform="rotate(-10 14.4 1.4)" fill="#A6E4F5" ${CL_OL}/><ellipse cx="34.4" cy="1.4" rx="3.7" ry="4.5" transform="rotate(10 34.4 1.4)" fill="#A6E4F5" ${CL_OL}/><g fill="#4B93AD"><circle cx="13.2" cy="-.2" r=".7"/><circle cx="15.4" cy="1.6" r=".7"/><circle cx="35.6" cy="-.2" r=".7"/><circle cx="33.4" cy="1.6" r=".7"/></g>`+
    `<path d="M24-7.8c-.6-1.6 0-2.8 1.4-3.4M25-7.6c.6-1 1.6-1.4 2.6-1.2" fill="none" ${CL_OL}/><circle cx="24.4" cy="-1.8" r="6" fill="#FFD94A" ${CL_OL}/><circle cx="22.1" cy="-3" r="1.05" fill="#24150B"/><circle cx="26.7" cy="-3" r="1.05" fill="#24150B"/><path d="M22.8-1.4h3.2L24.4 1z" fill="#FF8A2B" stroke="#3B2414" stroke-width=".8" stroke-linejoin="round"/>`+
    `<path d="M7.6 5.4 13 8M41.4 5 36 7.8M6.8 11.4l5-.8M42.2 11l-5.2-.6" fill="none" stroke="#3B2414" stroke-width="2.6" stroke-linecap="round"/><path d="M7.6 5.4 13 8M41.4 5 36 7.8M6.8 11.4l5-.8M42.2 11l-5.2-.6" fill="none" stroke="#B57A3C" stroke-width="1.2" stroke-linecap="round"/>`+
    `<path d="M9 4.6c9.6-2 21.2-2 30.8 0 .8 4-.6 7.8-3.4 10-7.8-1.6-16.2-1.6-24 0C9.6 12.4 8.2 8.6 9 4.6z" fill="#A66A30" ${CL_OL}/>`+
    `<path d="M11 7.4c5 2.2 9.6.4 13.4-.6s9-1 13.4 1M12.4 11.8c4.4-2.8 9-2.4 12.6-1.4s7.6 1.2 11.2-.6" fill="none" stroke="#E0AC66" stroke-width="1.3" stroke-linecap="round"/><path d="M14 5l5.4 6.4M27 4.4l-4 7.6M35.4 5.4l-5 6.4" fill="none" stroke="#6E4220" stroke-width="1.1" stroke-linecap="round"/>`},
  {id:'jester', slot:'head', name:'Jester hat', price:20, week:4, front:
    `<path d="M18 11C17.4 3.4 19.4-4.4 24.4-9.6c5 5.2 7 13 6.4 20.6z" fill="#FFC93C" ${CL_OL}/>`+
    `<path d="M11.6 12.4C11.4 6.6 9.8 3.6 5.2 4.2 5.6-2.6 11-6.2 16.2-3.8c4.6 2 7.4 8 8.2 15.4z" fill="#8A4FE0" ${CL_OL}/><path d="M37.2 12.4c.2-5.8 1.8-8.8 6.4-8.2C43.2-2.6 37.8-6.2 32.6-3.8c-4.6 2-7.4 8-8.2 15.4z" fill="#F0476B" ${CL_OL}/>`+
    `<path d="M9.8-.4c1.6-1.6 3.6-2 5.6-1.2" fill="none" stroke="#C9A4FF" stroke-width="1.5" stroke-linecap="round"/><path d="M33.6-1.8c2-.6 3.8 0 5.2 1.4" fill="none" stroke="#FFA9BC" stroke-width="1.5" stroke-linecap="round"/>`+
    `<path d="M10.6 14.4c-.5-1.8-.4-3.4.2-4.6 8.8-1.6 18.4-1.6 27.2 0 .6 1.2.7 2.8.2 4.6-9.2-1.6-18.4-1.6-27.6 0z" fill="#3FB6A8" ${CL_OL}/>`+
    `<circle cx="5" cy="5.6" r="2.7" fill="#FFE07A" ${CL_OL}/><circle cx="43.8" cy="5.6" r="2.7" fill="#FFE07A" ${CL_OL}/><circle cx="24.4" cy="-10.4" r="2.7" fill="#FFE07A" ${CL_OL}/>`},
  {id:'mushroom', slot:'head', name:'Mushroom cap', price:20, week:5, front:
    `<path d="M9.6 9.6c9.4-2.4 20.2-2.4 29.6 0-1.6 2.6-3 4-4.4 4.6-6.8-1.4-14-1.4-20.8 0-1.4-.6-2.8-2-4.4-4.6z" fill="#FFF1D6" ${CL_OL}/><path d="M16.4 10l.8 2.6M21.8 9.4l.2 2.8M27 9.4l-.2 2.8M32.4 10l-.8 2.6" fill="none" stroke="#D9B98A" stroke-width="1" stroke-linecap="round"/>`+
    `<path d="M5.4 8.4C4.8-3.4 13.4-11 24.4-11s19.6 7.6 19 19.4c-.1 1.8-2 2.5-3.8 2-9.8-2.6-20.6-2.6-30.4 0-1.8.5-3.7-.2-3.8-2z" fill="#E5383B" ${CL_OL}/>`+
    `<g fill="#FFFFFF"><ellipse cx="24.8" cy="-3.6" rx="4.6" ry="4"/><ellipse cx="12.4" cy="2.4" rx="3" ry="3.4" transform="rotate(24 12.4 2.4)"/><ellipse cx="36.6" cy="2" rx="3.1" ry="3.5" transform="rotate(-24 36.6 2)"/><ellipse cx="20" cy="5.6" rx="2" ry="1.6"/><ellipse cx="29.6" cy="5.4" rx="1.7" ry="1.4"/><circle cx="15.4" cy="-5" r="1.5"/><circle cx="33.4" cy="-5.6" r="1.4"/></g>`},
  {id:'cupcake', slot:'head', name:'Cupcake hat', price:20, week:6, front:
    `<path d="M11 2.6h26.8l-2 10.8c-7.4-1.4-15.4-1.4-22.8 0z" fill="#5CC8E8" ${CL_OL}/><path d="M16.4 4l1.6 8M21.8 4l.7 7.4M27 4l-.7 7.4M32.4 4l-1.6 8" fill="none" stroke="#2C87A8" stroke-width="1.3" stroke-linecap="round"/>`+
    `<path d="M12.2 4.6C8.4 4.6 8-.6 12.2-1.4 12-5 14.8-6.4 17.6-6c1-3.6 4-4.8 6.8-4.8s5.8 1.2 6.8 4.8c2.8-.4 5.6 1 5.4 4.6C40.8-.6 40.4 4.6 36.6 4.6c-2 1.6-4.4 1.6-6.2.2-1.8 1.6-4.2 1.6-6 0-1.8 1.6-4.2 1.6-6 0-1.8 1.4-4.2 1.4-6.2-.2z" fill="#FF9CC6" ${CL_OL}/>`+
    `<path d="M14.4-.8c5.4 2 13.6 1.8 18.6-1.2M18.6-5c3.6 1.2 8.2 1 11.2-.8" fill="none" stroke="#E0609A" stroke-width="1.4" stroke-linecap="round"/>`+
    `<path d="M14 1.6l1.6.8M34.6.2l-1.4 1.2" stroke="#FFF" stroke-width="1.5" stroke-linecap="round"/><path d="M20.4 2.6l1.6-.8" stroke="#FFE066" stroke-width="1.5" stroke-linecap="round"/><path d="M27.6 2.4l1.6.6" stroke="#6E5BFF" stroke-width="1.5" stroke-linecap="round"/>`+
    `<circle cx="24.4" cy="-10.6" r="3" fill="#E5383B" ${CL_OL}/><circle cx="23.5" cy="-11.4" r=".8" fill="#fff"/>`},
  {id:'donut', slot:'head', name:'Donut halo', price:20, week:7, front:
    `<path fill-rule="evenodd" d="M10.4-4.4c0-4.2 6.2-6.8 14-6.8s14 2.6 14 6.8v1.6c0 4.2-6.2 6.8-14 6.8s-14-2.6-14-6.8zM19.4-4.6c0 1.3 2.2 2.2 5 2.2s5-.9 5-2.2-2.2-2.2-5-2.2-5 .9-5 2.2z" fill="#D9964A" ${CL_OL}/>`+
    `<path fill-rule="evenodd" d="M10.4-4.6c0-4 6.2-6.6 14-6.6s14 2.6 14 6.6c0 1.6-1.4 2.6-2.8 2.2-1.6 2.4-3.8 3-5.4 1.8-1.8 2.2-4.4 2.2-6 .8-2 1.6-4.8 1.2-6-.8-2 .8-4-.2-4.8-1.8-1.6.4-3-.6-3-2.2zM19.4-4.6c0 1.3 2.2 2.2 5 2.2s5-.9 5-2.2-2.2-2.2-5-2.2-5 .9-5 2.2z" fill="#FF7FB0" ${CL_OL}/>`+
    `<path d="M14-6.2l1.4-1M33.4-7l1.6.8M20-9l1.8.2" stroke="#FFF" stroke-width="1.5" stroke-linecap="round"/><path d="M27.4-9.2l1.8.4M15.4-3.4l1.6.6" stroke="#FFE066" stroke-width="1.5" stroke-linecap="round"/><path d="M31.6-3.4l1.6-.8M23.2-.8l1.8.1" stroke="#7FE3FF" stroke-width="1.5" stroke-linecap="round"/>`},
  // (gift) holiday hats: never sold, they come in the first daily present opened in their season
  {id:'santa', slot:'head', name:'Santa hat', gets:'a Santa hat', season:[[12,15],[1,1]], say:'ho ho ho. not a word.', front:
    `<path d="M12.6 10.4C12.2 1.4 17-7.4 25.6-9.2c7.6-1.4 13.6 3.4 15 11.2-2.4-1.8-4.6-2.4-6.6-1.8 1.8 3 2.6 6.4 2.6 10.2z" fill="#E5383B" ${CL_OL}/>`+
    `<path d="M34 .2C32.6-2 30.6-3.6 28.4-4.2" fill="none" stroke="#9E1F27" stroke-width="1.3" stroke-linecap="round"/><path d="M16.2 4.4C17.4.2 20-3.4 23.4-5.2" fill="none" stroke="#FF8A84" stroke-width="1.5" stroke-linecap="round"/>`+
    `<circle cx="41" cy="4.4" r="3.5" fill="#FFFFFF" ${CL_OL}/>`+
    `<path d="M11.6 14.6c-2.6-.2-3.4-3.8-1-5 .2-2.2 3.2-3 4.6-1.6 1.2-1.8 4-1.8 5-.2 1.2-1.6 4-1.7 5.2-.1 1.2-1.5 4-1.4 5 .3 1.4-1.4 4.4-1 5 1 2.4-.4 3.8 2 2.8 3.8-.4 1.4-1.8 1.9-3 1.5-7.6-1.4-15.8-1.3-23.6.3z" fill="#FFFFFF" ${CL_OL}/>`+
    `<path d="M14.6 11.9c6.2-1.2 13-1.3 19.4-.2" fill="none" stroke="#CFD6E4" stroke-width="1.1" stroke-linecap="round"/>`},
  {id:'bunny', slot:'head', name:'Bunny ears', gets:'bunny ears', season:[[3,22],[4,25]], say:'boing. there. happy?', front:
    `<path d="M11.4 14C15 8.4 19.4 6 24.4 6s9.6 2.2 13.2 7.2" fill="none" stroke="#3B2414" stroke-width="3.8" stroke-linecap="round"/><path d="M11.4 14C15 8.4 19.4 6 24.4 6s9.6 2.2 13.2 7.2" fill="none" stroke="#FF9DB8" stroke-width="1.9" stroke-linecap="round"/>`+
    `<path d="M15.2 9.4C10.6 2.6 9.8-11.6 14-14.4c4.8-1.6 8 10.6 7.2 21.4z" fill="#FFFFFF" ${CL_OL}/><path d="M16.4 5.8C13.8.8 13.2-8.2 15-10.6c2.4-.2 4 8 3.6 15.2z" fill="#FFA9C2"/>`+
    `<path d="M27.6 7C27-1.4 28.6-9.8 32.6-12.6c4.4-2.6 10.4 1 11.6 7.2-2.8 1.6-5.6 1-7.4-.6-.6 5-1.6 10.4-3.6 14.8z" fill="#FFFFFF" ${CL_OL}/><path d="M29.8 5.4c-.2-5.4.8-10.4 3-12.6.8 3.6.2 9.4-1.2 13.6z" fill="#FFA9C2"/><path d="M36.8-6c-.6-1.8-1.8-3-3.4-3.4" fill="none" stroke="#3B2414" stroke-width="1.1" stroke-linecap="round"/>`},
  {id:'pumpkin', slot:'head', name:'Pumpkin hat', gets:'a pumpkin hat', season:[[10,18],[10,31]], say:'boo. were you scared? be honest.', front:
    `<path d="M23.2-3.4c.2-2.6-.4-4.4-2-5.8l3.4-1.6c1.8 1.8 2.4 4.4 2.2 7.4z" fill="#5E9C3A" ${CL_OL}/>`+
    `<path d="M17.4-2.6C11.4-2.8 8.8 2.4 9.8 7c.6 3 2.4 4.8 4.6 5.6 6.4-1.4 13.6-1.4 20.2-.2 2.2-.8 4-2.6 4.6-5.6 1-4.6-1.8-9.6-7.8-9.4-1.8-1.6-4.4-2-7-2s-5.2.4-7 2z" fill="#FF8A2B" ${CL_OL}/>`+
    `<path d="M17.4-2.6c-3 3.6-3.6 9.4-2 14.4M31.4-2.6c3 3.6 3.6 9.4 2 14.2M24.4-3.8c-1.6 0-4.2 3.2-4.2 8.2 0 2.6.4 4.8 1 6.8M24.4-3.8c1.6 0 4.2 3.2 4.2 8.2 0 2.6-.4 4.8-1 6.8" fill="none" stroke="#C65A10" stroke-width="1.2" stroke-linecap="round"/><path d="M12.8 1.4c-.8 1.6-.8 3.2-.4 4.8" fill="none" stroke="#FFC27A" stroke-width="1.5" stroke-linecap="round"/>`+
    `<path d="M26.8-4.6c3-3.6 7.6-3.4 9.4-.8-2.6 2.4-6.6 2.8-9.4.8z" fill="#7CC04C" ${CL_OL}/>`},
  // ── face ──
  {id:'shades', slot:'face', name:'Sunglasses', price:8, front:
    `<path d="M13.6 18.4h9.6l-.6 4.2c-.4 2-2 3-4.2 3s-3.8-1-4.2-3zM24.8 18.4h9.6l-.6 4.2c-.4 2-2 3-4.2 3s-3.8-1-4.2-3z" fill="#1E1B2B" ${CL_OL}/>`+
    `<path d="M23.2 19.2h1.6M13.6 18.8l-3.2-.6M34.4 18.8l3.4-.8" fill="none" stroke="#1E1B2B" stroke-width="1.4" stroke-linecap="round"/>`+
    `<path d="M15.6 20.2l2.4 0M26.8 20.2l2.4 0" fill="none" stroke="#9FD8FF" stroke-width="1.2" stroke-linecap="round" opacity=".9"/>`},
  {id:'round', slot:'face', name:'Round glasses', price:4, front:
    `<circle cx="18.6" cy="21.6" r="5.1" fill="rgba(255,255,255,.14)" stroke="#2A2638" stroke-width="1.4"/><circle cx="29.4" cy="21.6" r="5.1" fill="rgba(255,255,255,.14)" stroke="#2A2638" stroke-width="1.4"/>`+
    `<path d="M23.6 21c.3-.7 .5-.7.4-.7M23.7 20.8q.3-.6.6 0M13.5 21l-3.2-1.4M34.5 21l3.6-1.6" fill="none" stroke="#2A2638" stroke-width="1.3" stroke-linecap="round"/>`},
  {id:'goggles', slot:'face', name:'Aviator goggles', feat:{how:'Win the "reach Space" dare', val:()=>dare.st.won.space|0, need:1}, front:
    `<path d="M10.2 12.6c8.6-2.6 19.4-2.8 28.6-.6l.4 2.6c-9.4-2.2-20-2-28.8.6z" fill="#7A4A22" ${CL_OL}/>`+
    `<circle cx="18.8" cy="11.4" r="4" fill="#8FD8FF" stroke="#B07A2E" stroke-width="2"/><circle cx="29.4" cy="11.2" r="4" fill="#8FD8FF" stroke="#B07A2E" stroke-width="2"/>`+
    `<circle cx="18.8" cy="11.4" r="5" fill="none" stroke="#3B2414" stroke-width=".9"/><circle cx="29.4" cy="11.2" r="5" fill="none" stroke="#3B2414" stroke-width=".9"/>`+
    `<path d="M17 10l1.4-1.2M27.6 9.8 29 8.6" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>`},
  {id:'patch', slot:'face', name:'Eye patch', feat:{how:'Beat 10 dares', val:()=>daresWon(), need:10}, front:
    `<path d="M32.4 18.6 39.4 12.8" stroke="#1E1B2B" stroke-width="1.4" stroke-linecap="round"/>`+
    `<path d="M25 19.6c.4-2.4 2.4-3.4 4.6-3.2 2.4.2 4.2 1.6 4.2 4.2 0 3.2-2 5.4-4.6 5.4s-4.6-2.6-4.2-6.4z" fill="#1E1B2B" ${CL_OL}/>`+
    `<path d="M27 19.4q1.6-1.4 3.6-.8" fill="none" stroke="#5B5670" stroke-width="1" stroke-linecap="round"/>`},
  {id:'stars', slot:'face', name:'Star glasses', price:16, front:
    `<path d="M22.6 20.6q1.4-.9 2.8 0M12.6 19.4l-2.6-.8M35.4 19.4l3-1" fill="none" stroke="#3B2414" stroke-width="2" stroke-linecap="round"/>`+
    `<path d="${CL_STAR(18.1,21.9,7,4.2)}${CL_STAR(29.9,21.9,7,4.2)}" fill="#FFD34D" ${CL_OL}/><path d="${CL_STAR(18.1,21.9,4,2.4)}${CL_STAR(29.9,21.9,4,2.4)}" fill="#7A3FD0" stroke="#7A3FD0" stroke-width=".5" stroke-linejoin="round"/>`+
    `<path d="M16.6 21.4l1.4-1.6M28.2 21.4l1.4-1.6" stroke="#fff" stroke-width="1.1" stroke-linecap="round"/>`},
  {id:'tache', slot:'face', name:'Moustache', price:22, front:
    `<g transform="translate(24 26.4) scale(.94 .78) translate(-24 -27.4)"><path d="M24 26.6c-1.8-1.8-5-1.6-6.8.4-1.6 1.8-4 1.8-5.2-.6-1.2 3.8 1.6 6.4 5.2 6.2 3-.2 5.4-1.4 6.8-3.2 1.4 1.8 3.8 3 6.8 3.2 3.6.2 6.4-2.4 5.2-6.2-1.2 2.4-3.6 2.4-5.2.6-1.8-2-5-2.2-6.8-.4z" fill="#3A2010" stroke="#241206" stroke-width=".8" stroke-linejoin="round"/>`+
    `<path d="M17 29.6c1.6 0 3.2-.6 4.4-1.6M31 29.6c-1.6 0-3.2-.6-4.4-1.6" fill="none" stroke="#7A4A24" stroke-width="1" stroke-linecap="round"/></g>`},
  {id:'hearts', slot:'face', name:'Heart glasses', gets:'heart glasses', season:[[2,7],[2,14]], say:"it's not a crush. it's glasses.", front:
    `<path d="M22.6 20.4q1.4-.9 2.8 0M12.8 19.4l-2.8-.8M35.2 19.4l3.2-1" fill="none" stroke="#3B2414" stroke-width="2" stroke-linecap="round"/>`+
    `<path d="${CL_HEART(18.2,21.8,1)}${CL_HEART(29.8,21.8,1)}" fill="#FF3D6E" ${CL_OL}/><path d="${CL_HEART(18.2,21.7,.62)}${CL_HEART(29.8,21.7,.62)}" fill="#8E1440"/>`+
    `<path d="M15.8 21l1.2-1.4M27.4 21l1.2-1.4" stroke="#FFD0DC" stroke-width="1.2" stroke-linecap="round"/>`},
  // ── neck ──
  {id:'scarf', slot:'neck', name:'Scarf', price:6, front:
    `<path d="M29.4 35.2c1.4 2.6 1.6 5.6 1 8.6l4-.6c.4-3.2-.2-6.2-1.6-8.6z" fill="#E8484A" ${CL_OL}/><path d="M30.4 40.6l3.6-.6" stroke="#FFF1D6" stroke-width="1.3"/>`+
    `<path d="M10.6 32.4c8.4 3 18.4 3 27 0l.8 3.4c-9.2 3.4-19.6 3.4-28.4 0z" fill="#E8484A" ${CL_OL}/>`+
    `<path d="M16 34.2l-.4 3.2M22.2 35.2v3.2M28.4 35l.4 3.2M34 33.8l.6 3" stroke="#FFF1D6" stroke-width="1.3" stroke-linecap="round"/>`},
  {id:'bow', slot:'neck', name:'Bow tie', price:3, front:
    `<g transform="translate(24 36.2) scale(1.25) translate(-24 -36.2)"><path d="M24 36.2 17.8 33c-.8 1.8-.8 4.4 0 6.4zM24 36.2l6.2-3.2c.8 1.8.8 4.4 0 6.4z" fill="#4C7DFF" ${CL_OL}/>`+
    `<rect x="22.2" y="34.4" width="3.6" height="3.6" rx="1.2" fill="#3460D6" ${CL_OL}/></g>`},
  {id:'medal', slot:'neck', name:'Medal', price:26, front:
    `<path d="M11 30.6C14.6 34 20 35.6 24.2 38.4 28.4 35.6 33.8 33.8 37.2 30.4" fill="none" stroke="#3B2414" stroke-width="5.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 30.6C14.6 34 20 35.6 24.2 38.4 28.4 35.6 33.8 33.8 37.2 30.4" fill="none" stroke="#3F74F5" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 30.6C14.6 34 20 35.6 24.2 38.4 28.4 35.6 33.8 33.8 37.2 30.4" fill="none" stroke="#FFFFFF" stroke-width=".9" stroke-linejoin="round"/>`+
    `<circle cx="24.2" cy="41" r="5" fill="#FFC93C" ${CL_OL}/><path d="${CL_STAR(24.2,41.1,3.2,1.5)}" fill="#FFF3B0" stroke="#B9770E" stroke-width=".7" stroke-linejoin="round"/>`},
  {id:'cape', slot:'neck', name:'Cape', feat:{how:'Clear the whole board 10 times', val:()=>stats.sweeps, need:10}, back:
    `<path d="M12 22c-3 6.4-6 13.4-7.6 21.2 2.4-1 4.6-.6 6.4.8 1.8-1.4 4-1.4 5.8 0h15c1.8-1.4 4-1.4 5.8 0 1.8-1.4 4-1.8 6.4-.8C42.2 35.4 39.2 28.4 36 22z" fill="#C42E3A" ${CL_OL}/>`+
    `<path d="M9.6 34.6c-1 2.6-1.8 5.2-2.4 7.8" fill="none" stroke="#E86A72" stroke-width="1.2" stroke-linecap="round"/>`+
    `<path d="M11.4 25.6 5.2 14.8l7.4 4.4zM36.6 25.6l6.2-10.8-7.4 4.4z" fill="#7A1622" ${CL_OL}/>`},
];
const closetDef=id=>CLOSET.find(d=>d.id===id)||null;
const closet={own:new Set(),on:{head:'',face:'',neck:''},spent:0,ot:0,seen:new Set(),wk:null,
  el:null,big:null,from:'',armed:'',met:null,checkAt:0,tell:false,actUntil:0,sayUntil:0,t:0};

/* ── what the player has ── */
const dailyDays=()=>{ let n=0; try{ for(const k in daily.d) if(daily.d[k]&&daily.d[k].n>0) n++; }catch(e){} return n; };   // (top tier) different days the Daily was played
const closetMet=d=>!!d.feat&&d.feat.val()>=d.feat.need;          // a feat item: earned (stats only grow, so for good)
const closetOwns=id=>{ const d=closetDef(id); return !!d&&(d.feat?closetMet(d):closet.own.has(id)); };
const closetSpendable=()=>Math.max(0,dare.st.cookies-closet.spent);
const closetCanBuy=id=>{ const d=closetDef(id); return !!d&&!d.feat&&!d.season&&!closet.own.has(id)&&closetSpendable()>=d.price&&weekOk(d); };
// (weekly hat) all from the day key, like the Daily and the present. Day 0 is a Monday; both hold before it too
const weekDay=key=>Math.round((Date.UTC(+key.slice(0,4),+key.slice(5,7)-1,+key.slice(8,10))-Date.UTC(2026,0,5))/864e5);
const weekNo=(key=dailyKey())=>Math.floor(weekDay(key)/7);
const weekLeft=(key=dailyKey())=>7-(weekDay(key)-weekNo(key)*7);   // 7 on Monday, 1 on Sunday
const weekHat=(key=dailyKey())=>CFG.WEEK_HAT?CLOSET.find(d=>d.week===(weekNo(key)%8+8)%8):null;   // the hat on the shelf, owned or not
const weekSale=()=>{ const d=weekHat(); return d&&!closet.own.has(d.id)?d:null; };   // ...while it is still to be had
const weekOk=d=>d.week===undefined||d===weekHat();       // an item cookies can buy today: any priced one, but only this week's of the eight
const weekNew=()=>!!stats.fin&&closet.wk!==weekNo()&&!!weekSale();   // the dot: this week's hat not looked at yet, affordable or not; not before the player has finished a game
const weekBadge=n=>n>1?n+' days left':'Last day';
// tapped while too dear: how many more, and when it leaves (a tile still up from last week, past midnight: it has left)
const weekSay=(d,more)=>!weekOk(d)?'too late. it left.':more+' more '+(more===1?'cookie':'cookies')+(weekLeft()>1?'. here till sunday.':'. last day.');
// (gift) holiday items. seasonOpen: is the day (a 'YYYY-MM-DD' key) inside the window, both ends in it; from after to: it wraps the new year
const seasonOpen=([[m0,d0],[m1,d1]],key)=>{ const a=m0*100+d0, b=m1*100+d1, t=+key.slice(5,7)*100+ +key.slice(8,10); return a<=b?t>=a&&t<=b:t>=a||t<=b; };
const seasonItem=key=>CLOSET.find(d=>d.season&&seasonOpen(d.season,key)&&!closet.own.has(d.id))||null;   // what a present opened on that day would also hold
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
// the tiles of a slot: this week's hat (it keeps the place all week, bought or not: a tile that jumped away at the buying tap would look lost), what cookies buy (cheapest first), the holiday items, then the feats
const closetRow=s=>{ const w=weekHat(), k=d=>d===w?-1:d.feat?2:d.season?1:0; return CLOSET.filter(d=>d.slot===s&&(!d.season||CFG.GIFT||closet.own.has(d.id))&&(d.week===undefined||d===w||closet.own.has(d.id))).sort((a,b)=>k(a)-k(b)||(a.price||0)-(b.price||0)); };
// within reach: what the dot is about (an item the player can buy now, or a feat item the player has earned) and the player has not seen yet
const closetNew=()=>CLOSET.filter(d=>(d.feat?closetMet(d):closetCanBuy(d.id))&&!closet.seen.has(d.id)).map(d=>d.id);

function loadCloset(){                                   // main.js, after the stats, Adventure and the dare jar have loaded
  try{
    const o=JSON.parse(localStorage.getItem(CLOSET_STORE)||'null');
    if(o&&o.v===1){
      if(Array.isArray(o.own)) for(const id of o.own){ const d=closetDef(id); if(d&&!d.feat) closet.own.add(id); }
      if(isInt(o.spent,0,1e6)) closet.spent=o.spent;
      if(isInt(o.ot,0,1e15)) closet.ot=o.ot;
      if(isInt(o.wk,-1e5,1e5)) closet.wk=o.wk;
      if(Array.isArray(o.seen)) for(const id of o.seen) if(closetDef(id)) closet.seen.add(id);
      if(o.on&&typeof o.on==='object') for(const s of CLOSET_SLOTS){ const id=o.on[s], d=closetDef(id); if(d&&d.slot===s&&closetOwns(id)) closet.on[s]=id; }
    }
  }catch(e){}
  closet.met=new Set(CLOSET.filter(closetMet).map(d=>d.id));   // feats held at launch: no "something new" line for those
}
function saveCloset(){
  const c=closet;
  try{ localStorage.setItem(CLOSET_STORE,JSON.stringify({v:1,own:[...c.own].sort(),on:{...c.on},spent:c.spent,ot:c.ot,seen:[...c.seen].sort(),wk:c.wk})); }catch(e){}
  if(typeof cloudDirty==='function') cloudDirty();
}
function closetBuy(id){                                  // true if bought (and put on)
  if(!closetCanBuy(id)) return false;
  closet.spent+=closetDef(id).price; closet.own.add(id); closet.seen.add(id);
  closetPut(id,true);
  return true;
}
function closetGive(id){ const d=closetDef(id); if(!d||!d.season) return; closet.own.add(id); closet.seen.add(id); closetPut(id,true); }   // (gift) a holiday item out of the present: owned, and on
function closetPut(id,on){                               // wear it (taking off what was in its slot) or take it off
  const d=closetDef(id); if(!d||(on&&!closetOwns(id))) return;
  closet.on[d.slot]=on?id:''; closet.ot=Date.now();
  saveCloset(); closetDressAll();
}

/* ── dressing a crumb: one function for every crumb on screen ── */
function closetDress(svg,on=closet.on){
  if(!svg) return;
  svg.querySelectorAll('.cl').forEach(g=>g.remove());
  const arm=svg.querySelector('.ab'), first=svg.firstChild;
  for(const s of ['neck','face','head']){                // the head item goes on last: a hat sits over goggles
    const d=closetDef(on[s]); if(!d) continue;
    const mk=(html,where)=>{ const g=document.createElementNS('http://www.w3.org/2000/svg','g'); g.setAttribute('class','cl cl-'+s+' cl-'+d.id+where); g.innerHTML=html; return g; };
    if(d.back) svg.insertBefore(mk(d.back,' clB'),first);
    if(d.front) svg.insertBefore(mk(d.front,''),arm);
  }
}
function closetDressAll(){ for(const e of [masc.el,hero.crumb,closet.big]) if(e) closetDress(e.querySelector('svg')); }   // (the menu's crumb is not in the page while no menu is up)

/* ── the card ── */
function closetInit(){
  const c=el('closetCrumb'); c.innerHTML='<div class="mb">'+MASCOT_SVG+'</div>';
  closet.big=c;
  el('closetBack').onclick=e=>{ e.stopPropagation(); closeCloset(); };
  el('closetJump').onclick=e=>{ e.stopPropagation(); gemJump(); };   // (gem looks) down to the Gems
  el('goalsCloset').onclick=e=>{ e.stopPropagation(); openCloset('goals'); };
  for(const id of ['startCloset','menuCloset']) el(id).onclick=e=>{ e.stopPropagation(); openCloset('home'); };   // the home cards' button; Back lands on the card it came from
  el('closetCard').addEventListener('click',()=>{ if(closet.armed){ closet.armed=''; renderCloset(); } });   // a tap anywhere else puts "Get it" away
  c.onclick=e=>{ e.stopPropagation(); closetAct('smug'); closetLine(sayPick('poke')); };
}
function closetStatus(d,key=dailyKey()){                               // the tile's second line: plainly how to get it, or what a tap does
  if(closet.on[d.slot]===d.id) return 'Wearing';
  if(closetOwns(d.id)) return 'Tap to wear';
  if(d.feat){ const v=Math.min(d.feat.val()|0,d.feat.need); return '🔒 '+d.feat.how+(d.feat.need>1?' · '+v+'/'+d.feat.need:''); }
  if(d.season) return closetHoliday(d,key).tile;
  if(closet.armed===d.id) return 'Get it · '+d.price+(d.price===1?' cookie':' cookies');
  const more=d.price-closetSpendable();
  return '🍪 '+d.price+(more>0?' · '+more+' more':'');
}
// (gift) an unowned holiday item: the tile's words, his line when it is tapped, and whether it can be had now
function closetHoliday(d,key){
  const back=MONTHS[d.season[0][0]-1];
  if(seasonOpen(d.season,key)){
    if(giftReady(key)) return {tile:'🎁 In today\'s present',say:"it's in today's present. go look.",now:true};
    if(giftDue(key)) return {tile:'🎁 Finish a game first',say:"finish a game. then check the logo."};   // no present before the first finished game
    if(seasonOpen(d.season,addDays(key,1))) return {tile:'🎁 In tomorrow\'s present',say:"tomorrow's present. be patient."};   // opened today already (a clock or a time zone moved)
  }
  return {tile:'🔒 Back in '+back,say:'back in '+back.toLowerCase()+'. I can wait.'};
}
function renderCloset(){
  closetDress(closet.big.querySelector('svg'));
  const sp=closetSpendable();
  el('closetJar').textContent='🍪 '+sp+(sp===1?' cookie':' cookies')+' to spend';
  const list=el('closetList'), top=list.scrollTop; list.textContent='';
  for(const s of CLOSET_SLOTS){
    list.append(Object.assign(document.createElement('p'),{className:'setgroup',textContent:{head:'Head',face:'Face',neck:'Neck'}[s]}));
    const g=document.createElement('div'); g.className='closetGrid';
    for(const d of closetRow(s)){
      const b=document.createElement('button'); b.type='button'; b.dataset.id=d.id;
      const own=closetOwns(d.id), on=closet.on[s]===d.id;
      b.className='clTile'+(on?' on':own?' own':d.feat?' feat':d.season?(closetHoliday(d,dailyKey()).now?' buy':' feat'):closet.armed===d.id?' armed':closetCanBuy(d.id)?' buy':' short');
      b.setAttribute('aria-pressed',on?'true':'false');
      b.innerHTML='<div class="crumbFig idle rm"><div class="mb">'+MASCOT_SVG+'</div></div><b></b><span></span>';
      closetDress(b.querySelector('svg'),{head:'',face:'',neck:'',[s]:d.id});
      b.querySelector('b').textContent=d.name; b.querySelector('span').textContent=closetStatus(d);
      if(d===weekSale()){ b.classList.add('week'); b.append(Object.assign(document.createElement('i'),{textContent:weekBadge(weekLeft())})); }
      b.onclick=e=>{ e.stopPropagation(); closetTap(d.id); };
      g.append(b);
    }
    list.append(g);
  }
  closetGems(list);
  list.scrollTop=top;
}
function closetTap(id){
  const d=closetDef(id), was=closet.armed; closet.armed='';
  if(closetOwns(id)){                                    // wear it, or take it off
    const off=closet.on[d.slot]===id;
    closetPut(id,!off);
    closetAct(off?'flat':'smug'); closetLine(sayPick(off?'closetOff':'closetOn'));
    toyPlay(0,t=>tone(t,{f0:off?900:620,f1:off?520:1180,pdur:.07,dur:.1,vol:.05,type:'triangle'}));
  } else if(d.feat){
    closetAct('flat'); closetLine('earn it. '+d.feat.how.toLowerCase()+'.');
  } else if(d.season){
    closetAct('flat'); closetLine(closetHoliday(d,dailyKey()).say);
  } else if(closetCanBuy(id)){
    if(was!==id) closet.armed=id;                        // the first tap asks: "Get it · 4 cookies"; the second buys
    else {
      closetBuy(id); closetAct('hop'); closetLine(sayPick('closetBuy'));
      toyPlay(0,t=>{ tone(t,{f0:1568,pdur:.02,dur:.12,vol:.05,type:'triangle'}); tone(t+.06,{f0:2093,pdur:.02,dur:.18,vol:.04,type:'triangle'}); });
      haptic('achieve');
    }
  } else {
    const more=d.price-closetSpendable();
    closetAct('flat'); closetLine(d.week===undefined?more+' more '+(more===1?'cookie':'cookies')+'. go win a dare.':weekSay(d,more));
  }
  renderCloset(); closetSyncDot();
}
/* ── (gem looks) the Gems section, after the three slots: every gem look the player can pick, with four gems drawn in it. The ones
   the player has are put on with a tap; the priced ones (render.js SKINS `price`) are bought like an item, out of the same `spent`,
   and then sit in the same saved set as every other look (ui.js `unlocked`). The rest open by the best score, as before. ── */
const GEM_ART=new Map();                                 // the tiles' drawings, kept: the list is rebuilt at every tap
function gemArt(s){
  const w=Math.round(29*U), key=s.id+'@'+w+'x'+dpr; let cv=GEM_ART.get(key);
  if(!cv){
    if(GEM_ART.size>40) GEM_ART.clear();                // (iPad) a screen resized again and again
    cv=document.createElement('canvas'); cv.width=cv.height=Math.round(w*2*dpr);
    const x=cv.getContext('2d'), h=cv.width/2;
    [0,1,2,4].forEach((gi,i)=>x.drawImage(s.render(w,GEMS[gi]),(i%2)*h,(i>>1)*h,h,h));
    GEM_ART.set(key,cv);
  }
  return cv;
}
const gemCanBuy=s=>!!s.price&&!isUnlocked(s.id)&&closetSpendable()>=s.price;
// the ones the player can use, then the ones for sale (cheapest first), then the ones a score opens (lowest first)
const gemRow=()=>{ const k=s=>isUnlocked(s.id)?0:s.price?1:2; return PICKABLE_SKINS.slice().sort((a,b)=>k(a)-k(b)||(k(a)?(a.price||a.unlock)-(b.price||b.unlock):0)); };
function gemStatus(s){
  if(CFG.STYLE===s.id) return 'Using';
  if(isUnlocked(s.id)) return 'Tap to use';
  if(!s.price) return '🔒 Best '+s.unlock.toLocaleString('en-US');
  if(closet.armed==='gem:'+s.id) return 'Get it · '+s.price+' cookies';
  const more=s.price-closetSpendable();
  return '🍪 '+s.price+(more>0?' · '+more+' more':'');
}
function closetGems(list){                               // renderCloset's last step
  el('closetJump').hidden=!CFG.GEM_SHOP;                 // the pill beside the cookie count: Gems are the last section of a long list
  if(!CFG.GEM_SHOP) return;
  list.append(Object.assign(document.createElement('p'),{className:'setgroup gems',textContent:'Gems'}));
  const g=document.createElement('div'); g.className='closetGrid';
  for(const s of gemRow()){
    const b=document.createElement('button'), on=CFG.STYLE===s.id; b.type='button'; b.dataset.gem=s.id;
    b.className='clTile gem'+(on?' on':isUnlocked(s.id)?' own':!s.price?' feat':closet.armed==='gem:'+s.id?' armed':gemCanBuy(s)?' buy':' short');
    b.setAttribute('aria-pressed',on?'true':'false');
    b.append(gemArt(s),Object.assign(document.createElement('b'),{textContent:s.name}),Object.assign(document.createElement('span'),{textContent:gemStatus(s)}));
    b.onclick=e=>{ e.stopPropagation(); gemTap(s.id); };
    g.append(b);
  }
  list.append(g);
}
function gemJump(){                                      // the Gems heading to the top of the list, as far as the list scrolls (the ratio: the card is zoomed on an iPad)
  const l=el('closetList'), h=l.querySelector('.setgroup.gems'); if(!h) return;
  const a=l.getBoundingClientRect(), b=h.getBoundingClientRect(), top=l.scrollTop+(b.top-a.top)*l.clientHeight/a.height;
  if(reduce) l.scrollTop=top; else l.scrollTo({top,behavior:'smooth'});
}
function gemBuy(s){                                      // true if bought (and put on)
  if(!gemCanBuy(s)) return false;
  closet.spent+=s.price; unlocked.add(s.id);
  saveCloset(); setSkin(s.id);                           // setSkin saves the looks
  return true;
}
function gemTap(id){
  const s=PICKABLE_SKINS.find(k=>k.id===id), was=closet.armed; closet.armed='';
  if(!s) return;
  if(CFG.STYLE===id){ closetAct('flat'); closetLine('those are on already.'); }
  else if(isUnlocked(id)){
    setSkin(id); closetAct('smug'); closetLine(sayPick('gemOn'));
    toyPlay(0,t=>tone(t,{f0:620,f1:1180,pdur:.07,dur:.1,vol:.05,type:'triangle'}));
  } else if(!s.price){
    closetAct('flat'); closetLine('score '+s.unlock.toLocaleString('en-US')+' first.');
  } else if(gemCanBuy(s)){
    if(was!=='gem:'+id) closet.armed='gem:'+id;          // as for an item: the first tap asks, the second buys
    else {
      gemBuy(s); closetAct('hop'); closetLine(sayPick('closetBuy'));
      toyPlay(0,t=>{ tone(t,{f0:1568,pdur:.02,dur:.12,vol:.05,type:'triangle'}); tone(t+.06,{f0:2093,pdur:.02,dur:.18,vol:.04,type:'triangle'}); });
      haptic('achieve');
    }
  } else {
    const more=s.price-closetSpendable();
    closetAct('flat'); closetLine(more+' more '+(more===1?'cookie':'cookies')+'. go win a dare.');
  }
  renderCloset(); closetSyncDot();
}
function closetAct(name){                               // the big crumb's face, and its movement (none with reduced motion)
  const c=closet.big, a=MASCOT_ACT[name];
  c.className='crumbFig '+name+(reduce?' rm':'');
  clearTimeout(closetAct.t); closetAct.t=setTimeout(()=>{ c.className='crumbFig idle'+(reduce?' rm':''); },a?a.ms:1300);
  if(a&&a.move&&!reduce) c.firstChild.animate(a.move,{duration:a.dur,easing:'ease-out'});
}
function closetLine(txt){
  const b=el('closetSay'); b.textContent=txt; b.hidden=false;
  if(!reduce) b.animate([{transform:'scale(.6)',opacity:0},{transform:'none',opacity:1}],{duration:200,easing:'cubic-bezier(.3,1.5,.6,1)'});
  clearTimeout(closetLine.t); closetLine.t=setTimeout(()=>{ b.hidden=true; },2600);
}
function openCloset(from,id=''){                         // from: 'goals' (the Goals card's button), 'home' (the menu's crumb) or 'over' (the payout on the game-over card, pay.js). id: the item to open at
  giftFlush();                                          // (gift) the present's cookies still in the air are paid first, so the count is right
  pauseForMenu();
  closet.from=from; closet.armed=closetCanBuy(id)?id:'';   // (pay) opened at an item the player can afford: one tap buys it
  closet.tell=false;
  for(const d of CLOSET) if(d.feat?closetMet(d):closetCanBuy(d.id)) closet.seen.add(d.id);   // seen: the dot goes
  if(CFG.WEEK_HAT) closet.wk=weekNo();
  saveCloset(); renderCloset();
  el('closetSay').hidden=true; closet.big.className='crumbFig idle'+(reduce?' rm':'');
  el('closetCard').hidden=false; el('closetList').scrollTop=0; if(id) closetShow(id); closetSyncDot();
}
function closetShow(id){                                 // (pay) the item's tile to the middle of the list, as far as the list scrolls (the ratio: the card is zoomed on an iPad)
  const l=el('closetList'), t=l.querySelector('.clTile[data-id="'+id+'"]'); if(!t) return;
  const a=l.getBoundingClientRect(), b=t.getBoundingClientRect();
  l.scrollTop+=(b.top+b.height/2-a.top-a.height/2)*l.clientHeight/a.height;
}
function closeCloset(){                                  // back to where the player came from: the card under it is still up
  el('closetCard').hidden=true; closet.armed='';
  if(!el('goalsCard').hidden) renderGoals();
  payRefresh();                                         // (pay) the game-over card's row: what the player wants next may have changed
  const g=goalsSub(); el('menuGoalsSub').textContent=g; el('startGoalsSub').textContent=g;
  closetSyncDot();
  if(!overlayOpen()) paused=false;
}
function closetFromHero(){                               // home.js: the menu's crumb was tapped; he smirks, then opens his closet
  setTimeout(()=>{ if(hero.card&&el('closetCard').hidden) openCloset('home'); },reduce?0:420);
}
let closetDotOn=null;
const CLOSET_BTNS=['startCloset','menuCloset'];          // the home cards' Closet buttons: the cookies to spend, and the dot
function closetLabel(){
  const n=closetSpendable(), t='🎩 Closet'+(n>0?' · 🍪 '+n:'');
  for(const id of CLOSET_BTNS){ const b=el(id); if(b.textContent!==t) b.textContent=t; }
}
function closetSyncDot(){
  closetLabel();
  const on=closetNew().length>0||weekNew(); if(on===closetDotOn) return; closetDotOn=on;
  for(const id of ['startGoals','menuGoals','goalsCloset',...CLOSET_BTNS]) el(id).classList.toggle('dot',on);
}
// mascot.js mascotStep, every drawn frame (cheap: twice a second): the dot, and a feat item earned mid-run gets one quiet line
function closetStep(now){
  if(now<closet.checkAt||!closet.met) return; closet.checkAt=now+500;
  for(const d of CLOSET) if(d.feat&&!closet.met.has(d.id)&&closetMet(d)){ closet.met.add(d.id); if(!closet.seen.has(d.id)) closet.tell=true; }
  if(closet.tell&&state==='play'&&CFG.FX_MASCOT&&!hero.card&&!hero.falling&&!masc.el.hidden&&!dare.q.length&&dareQuiet(now)&&crumbSay(sayPick('closetNew'),2600,'say dare',false)) closet.tell=false;
  closetSyncDot();
}
closetInit();
