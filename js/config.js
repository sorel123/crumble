// Crumble — Tunable constants (CFG) — start here.
// Plain script, loaded in order by index.html; shares globals with the other js/ files.
/* ═══════════════════════════════════════════════════════════════
   TUNE THESE
   ═══════════════════════════════════════════════════════════════ */
// shared DOM lookup, used by every js/ file (defined here because this file loads first)
function el(id){ return document.getElementById(id); }

/* (8.0) Every point in the game is SCORE_SCALE times the old number, so a score reads as a big satisfying figure (a 40-point
   clear is now 400). Score-valued constants below are written as old*SCORE_SCALE; migrateScale() (save.js) rescales saves once. */
const SCORE_SCALE = 10;

const CFG = {
  GRID: 8,
  REC_PLAY: false,   // the play recorder (save.js): one record per tray in localStorage (Admin: Copy play log); always on with ?dev
  DEV_MODE: new URLSearchParams(location.search).has('dev'), // Admin panel only when the URL has ?dev (also ignores saved panel overrides otherwise)
  APP_STORE_ID: '',      // the app's Apple ID, 6833015504 (App Store Connect, App Information). Set it here ON LAUNCH DAY: the web start card then
                         // links to the App Store (before release that link would show Apple's "not available" page). Safari's banner is index.html's apple-itunes-app tag.
  THEME: 'classic',      // a THEMES id — Classic (steel sky, navy board) by default; Night and the light modes in Settings → Look
  STYLE: 'jewel',        // a SKINS id — Jewels (the faceted gems of the icon) by default since the 2026-11 rebrand; Blocks and the rest are picked in Settings; some are unlockable
  MOTIF: 'none',         // a MOTIFS id — face motif stamped on every tile, independent of skin
  UNLOCK_ALL: false,     // dev: pretend every skin is unlocked
  HOME_WORLD: 'night',   // a HOME_WORLDS id, or a discovered TRANSFORMS id — the player's default background
  UNLOCK_ALL_WORLDS: false, // dev: every world selectable regardless of discovery

  // pressure and recovery (plan 6.1, Endless and Daily): the dealer reads the ROOM left on the board (room(), solver.js:
  // how many placements a set of mid and big reference pieces still has, 1 = empty, 0 = only small pieces fit) and
  // moves through phases: calm -> building -> edge (held a few trays, no help) -> recovery (a sequence to spot) -> relief.
  ROOM_OK:        0.55,  // room at or above this is calm; below it the pressure is building
  ROOM_EDGE:      0.30,  // room below this is the edge: cramped, honest trays, no help, held EDGE_HOLD_MIN..MAX trays
  EDGE_HOLD_MIN:  2,
  EDGE_HOLD_MAX:  3,
  RECOVERY_TRIES: 2,     // recovery hands in a row before the dealer goes back to edge trays (a miss can really lose)
  RELIEF_TRAYS:   2,     // guided trays earned by the clear that gets the player out of the edge (the first may be a planned sweep)
  GIFT_CHANCE:    0.12,  // odds a calm tray is a guided one anyway, so a strong player still meets directed hands
  HONEST_TRIES:   2,     // candidate hands an honest tray looks at (the tidiest playable of these): a light hand, not a search
  BUILD_BIAS:     0.3,   // building phase: the crowded-board small-piece bias is scaled by this, so big pieces keep coming

  // payoff waves, setups and closers (plan 7.3, Endless and Daily; see solver.js)
  WAVE_MIN:       3,     // a payoff tray is due every WAVE_MIN..WAVE_MAX trays (8.2: was 4..6)
  WAVE_MAX:       5,
  PAYOFF_LINES:   2,     // a payoff hand: a big block clearing this many lines in one drop (8.2: failing that, any piece that does)
  PAYOFF_TRIES:   12,    // candidate payoff hands looked at
  BUILD_UP:       4,     // (8.2) the honest tray before a payoff favours a hand whose tidiest play leaves a gap a big block clears 2+ lines in (score per such block)
  BUILD_TRIES:    6,     // ...and looks at this many candidate hands, not HONEST_TRIES
  BUILD_W:        1.6,   // weight on the squaring-off pieces (2x2, 2x3, 3x2, 1x3/3x1, 1x4/4x1) in ordinary trays
  SETUP_CHANCE:   0.75,   // per tray, odds an open setup's exact piece is dealt (one offer per setup)
  SETUP_TRAYS:    3,     // trays a setup stays open
  SETUP_WALLED:   0.85,  // share of a hole's edge neighbours that must be filled or wall for it to count as squared off
  CLOSER_GEMS:    14,    // a clear leaving this many gems or fewer earns a closer (a planned sweep with a shimmer on the tray)
  CLOSER_COMBO:   3,     // ...so does reaching this combo (and getting out of an edge hold)
  CLOSER_TARGET:  20,    // most empty cells a closer's three pieces may fill
  CLOSER_COOL:    5,     // trays after a closer before the next
  SWEEP_HUNT_CELLS: 22,  // (1.1 A) the sweep hunt: most empty cells in a cover (the rows/columns a sweep completes)
  SWEEP_HUNT_NODES: 4000,//   search cap per hunt
  SWEEP_HUNT_COVERS: 16, //   most covers tried per hunt (tightest first)
  CHASE_GEMS:     26,    // (1.1 A) two-tray chase: no sweep on a board of this many gems or fewer deals a set-up hand toward one
  CHASE_TRIES:    0,     //   candidate set-up hands looked at (0 = off: measured too small a gain for its cost; see chaseSteps)
  CHASE_NODES:    1500,  //   hunt cap per candidate
  CHASE_COOL:     5,     //   trays after a chase that found nothing before the next search
  CHASE_EVAL:     1200,  //   solver budget per candidate (only the boards it can leave are wanted)
  RUN_TRAYS:      3,     // (1.1) the sweep run: most trays dealt toward a sweep on a low calm board (0 = off; see runHandSteps)
  RUN_GEMS:       20,    //   ...starts on a board of this many gems or fewer
  RUN_SLACK:      4,     //   ...and ends if the board grows past RUN_GEMS + this
  RUN_TRIES:      48,    //   candidate hands per run tray (each played out the quick way, predictPlay)
  RUN_HUNTS:      8,     //   ...of which the closest to a sweep are hunted
  RUN_COOL:       6,     //   trays after a run (paid or not) before the next run or closer
  SWEEP_AIM:      0,     // (1.1 A) off cooldown, ordinary hands lean toward boards close to a sweep: score per empty cell of the gap (0 = off).
                         //   Off: it is help on honest trays, so it belongs to the Endless pacing decision. Measured at 1 (with the chase on):
                         //   sweep hands 1 per 120-210 trays instead of 1 per 190-220, games longer; at 4 games got much shorter (boards worse).
  AIM_GEMS:       30,    //   ...on boards of this many gems or fewer
  AIM_TRIES:      6,     //   ...and an honest tray looks at this many candidates, not HONEST_TRIES
  DRY_TRAYS:      4,     // trays with no clear that make a payoff tray due now (lines, never a sweep; 8.2: was 6)
  JACKPOT_MIN:    8,     // (8.2) a jackpot hand, behind the scenes (no banner, no multiplier): all three pieces clear JACKPOT_LINES+
  JACKPOT_MAX:    12,    //   lines in sequence (or a planned sweep), due every JACKPOT_MIN..MAX trays; it waits while the board is on the edge
  JACKPOT_LINES:  3,
  JACKPOT_DRY:    1,     //   each tray with no clear brings it this many trays sooner (a dry spell runs it forward)
  JACKPOT_TRIES:  48,    //   candidate hands the jackpot search looks at
  JACKPOT_EACH:   15,    //   score per piece of the hand that clears a line right now (so it pays drop by drop, not only to a planned order)
  BIG_FLOOR:      5,     // pieces of 4+ cells across any five trays, kept where they fit
  FX_CLOSER_GLOW: true,  // the shimmer behind a closer tray

  // (1.1 G) coaster dealing, Endless and Daily: the tide deals EASY stretches (big pieces that fit, lines everywhere) and
  // LEAN ones (awkward pieces, few free clears), and every tray has a solution; see solver.js "Coaster dealing". Challenge,
  // Adventure and the guided first game do not use it. Nothing on screen shows the stretch.
  TIDE:           true,  // off = the 1.0 dealer (payoff waves, jackpots, setups, gifts) for Endless and Daily too
  TIDE_EASY_MIN:  10,    // an EASY stretch lasts this many trays at least...
  TIDE_EASY_MAX:  18,    //   ...and at most (rolled per stretch)
  TIDE_LEAN_MIN:  6,     // a LEAN stretch, the same
  TIDE_LEAN_MAX:  10,
  TIDE_SMALL:     0.4,   // weight on pieces of 3 cells or fewer, both stretches (lower = bigger pieces overall)
  TIDE_FIT:       0.6,   // EASY: how much a piece's fit to the board (lines its best drop clears, how flush it sits) raises its odds
  EASY_BIG:       2.5,   // EASY: score per cell of the hand (higher = bigger pieces win more of the search)
  EASY_ROOM:      15,    // EASY: score for the room left by the player's likely play (0..1 room), so big pieces come where they leave space
  EASY_CASH:      2,     // (round 2) EASY: score per gem the hand can clear (a cash-in tray)
  EASY_SWEEP:     60,    //   ...a hand the player's quick play would sweep with
  EASY_STEER:     3,     //   ...late in the stretch, minus this per cell of distance to a sweep on the board the player will leave
  EASY_LOW:       2,     //   ...minus this per gem left on the board the player's quick play leaves (EASY drives the board down)
  EASY_RUN_GEMS:  28,    // (round 2) in EASY the sweep run starts on boards this low (0 = as in calm), and neither it nor the sweep hunt waits for a cooldown
  EASY_RUN_TRAYS: 5,     //   ...and an EASY sweep run lasts up to this many trays
  BIG_SOLVE: 18,         // (round 3) an EASY tray on a board with BIG_READY nearly-done lines hunts the hand that clears the most lines at once (points per line past 2; 0 = off)
  BIG_READY: 3,          //   ...nearly-done lines it takes
  BIG_FIRST: 2,          //   ...the first this many EASY trays of a stretch skip the sweep run for it
  BIG_READY_CELLS: 5,    //   ...cells of 8 a line needs to count as nearly done
  SWEEP_EASE_K: 8,       // (round 5) plays a sweep hand is tried with, varied like a person (sweepEase); 0 = off
  SWEEP_EASE: 0.5,       //   ...share of them that must sweep for a run hand to count as a sweep
  SWEEP_EASE_W: 4,       //   ...the sweep hunt's score for a hand every such play sweeps
  SWEEP_EASE_HUNT: 0,    //   ...a hunted sweep hand is only dealt if this share of those plays sweep (0 = always)
  EASY_RECT: true,       // (round 5) EASY stretches deal rectangles and bars only: boards stay blocky, so big clears and board clears line up for a person
  CROWD_ROOM: 0.35,      // (round 6) a board tighter than this (roomBits) or with CROWD_GEMS gems is crowded: every tray brings a piece that finishes a line (0 = off)
  CROWD_GEMS: 34,        //   ...gems that count as crowded whatever the room
  CROWD_TWO: 0.5,        //   ...odds a crowded-board candidate carries two such keys
  CROWD_KEY: 20,         //   ...score per key piece (up to two), and three times it off for a tray with none
  CHAIN_BUILD: 0.8,      // (round 6) odds the tray after a board clear is big matching pieces that rebuild rows (the study's chain of clears)
  OPEN_BUILD: 0.7,       // (round 4) odds an Endless or Daily game opens on an empty board with three of one piece (rectangle, bar or big L) to build off
  MATCH: 25,             // (round 4) EASY score for a tray of three alike (60% of it for two alike): a tray the player reads as one plan
  MATCH_TRY: 0.35,       //   ...odds an EASY candidate is built that way
  FOLLOW: 40,            // (round 4) EASY penalty for a tray with no piece that clears right now, when the board has one
  SMALL_CAP: 30,         // (round 3) EASY penalty per small piece (3 cells or fewer) past the first in a tray, unless the tray clears the board; any value above 0 also keeps sweep-run trays to one small piece
  LEAN_PUZZLE:    25,    // (round 2) LEAN: score for a tray where a piece only fits after another clears (hard, then you see it)
  LEAN_PUZZLE_TRY: 0.35, //   ...odds a LEAN candidate carries such a piece
  EASY_TRIES:     24,    // candidate hands an EASY tray looks at
  LEAN_TRIES:     16,    // candidate hands a LEAN tray looks at
  LEAN_LINES:     1,     // a LEAN tray offers at most about this many lines (unless it is a rescue)
  LEAN_DRY:       3,     // LEAN's quiet rescue: after this many trays with no clear a piece that clears comes...
  LEAN_ROOM:      0.3,   //   ...and on any board with less room than this (the player made a mess: the dealer helps instead of holding to the stretch)
  SOUND_ROOM:     0.12,  // a piece's sound spot may cost at most this much room (0..1) when it clears nothing
  // (sky bite) "The sky fights back": in Endless each journey stop deals a little leaner than the last (solver.js skyBite).
  // bite = SKY_BITE_SCALE x SKY_BITE[stop], past Space SKY_BITE[5] + SKY_DEEP_BITE per Deep space stop, uncapped. It only
  // shifts the tide's odds and lengths (BITE_*: how far each moves at bite 1, Space); every tray still has a solution. The
  // person-like bot's game is very sensitive to these (a few percent per knob changes its hazard a lot), hence the small
  // BITE_* values. 0 = today's dealing exactly.
  SKY_BITE_SCALE: 1,     // 1 = on, 0 = off (the dealer is exactly as before)
  SKY_BITE:       [0,.05,.15,.25,.4,.7], // per stop: dawn, day, golden hour, night, aurora, space (dawn stays a warm-up; bite 1 is reached at Deep space 1)
  SKY_DEEP_BITE:  .5,    // each Deep space stop past Space adds this (Deep space 4 = bite 2.7)
  SKY_DEEP_EVERY: 12000*SCORE_SCALE,     // points per Deep space stop past the last JOURNEY_AT threshold (sweeps still jump a stop each)
  BITE_EASY:      .08,   // EASY stretches this much shorter at bite 1 (at most 90%)
  BITE_LEAN:      .12,   // LEAN stretches this much longer at bite 1
  BITE_SMALL:     .1,    // pieces of 3 cells or fewer this much rarer at bite 1 (bigger pieces; at most 90%)
  BITE_CROWD:     .1,    // comeback keys: the crowded-board line this much tighter at bite 1 (room x (1-k), gems + 8k), two keys rarer
  BITE_RESCUE:    .1,    // LEAN's quiet rescue: its room line this much tighter, and 2k more dry trays before it (rounded)
  BITE_KEY:       .05,   // EASY: odds a candidate carries a clearing key this much lower at bite 1
  BITE_RUN:       .1,    // sweep steering: EASY's sweep-run board size, its sweep pull and the chain after a board clear, this much less at bite 1
  BITE_EDGE:      .06,   // the 6.1 edge (and its recovery trays) starts at this much less room at bite 1

  // the home dealer (solver.js "The home dealer"): every piece has a home and the tray is cut from the board. Replaces the
  // tide in Endless and Daily when on; Challenge and Adventure never use it. Also on with ?dealer=home in the URL (off: ?dealer=tide).
  DEALER_HOME: /[?&]dealer=home(&|$)/.test(location.search),   // off by default
  HOME_BUMP:      2,     // a home that clears nothing may raise the raggedness (walls count as filled) by at most this (0 = only snug spots)
  HOME_COOL_MIN:  8,     // after win mode, this many cool trays at least (TWIST and STEADY, never a gift)...
  HOME_COOL_MAX:  12,    //   ...and at most (rolled per stretch)
  HOME_EARN:      3,     // after the cool stretch win mode starts once this many lines are nearly done (or a crowded or low board)
  HOME_WIN_WAIT:  4,     // ...or anyway after this many warm trays
  HOME_WIN_MAX:   8,     // win mode lasts until the board is wiped (and its BUILD tray), or this many trays...
  HOME_WIN_DRY:   2,     //   ...or this many trays in a row in which the player cleared no line
  HOME_TWIST:     0.95,   // odds a cool tray is a TWIST (builds the board up, 0-1 lines) rather than a STEADY (1-2 lines)
  HOME_RESCUE_ROOM: 0.1,  // a board with less room than this gets a rescue tray whatever the phase (in a cool stretch no gift)
  HOME_FINISH_GEMS: 18,  // a board this low (and not empty) is low: FINISH trays may come, and a home that clears nothing must sit flush
  HOME_FINISH:    0.6,   // odds a low board gets a FINISH tray (the pieces that clear it, or leave the least), any phase
  HOME_FINISH_HOT: 0.85, //   ...the odds in win mode (the heater)
  HOME_FINISH_MAX: 3,    // at most this many FINISH trays in a row, then the phase's own kind
  HOME_BLOCKY:    false, // (experiment) the cool stretch deals TIGHT trays: big pieces at strictly flush homes that keep the gems in few lines (no scatter); win mode prefers big multi-line drops
  HOME_WIPE_KEEP: 0.75,  // after the n-th board wipe in a row (each within 4 trays of the last) the chain's help carries on with odds this^n, else a cool stretch without it

  // the study curve (solver.js "The study curve"): no phases, every slot's class is rolled from what 253 recorded trays
  // showed. Endless and Daily only; beats DEALER_HOME when both are on. Also on with ?dealer=curve in the URL.
  DEALER_CURVE: /[?&]dealer=curve(&|$)/.test(location.search),   // off by default
  CURVE_TABLE: [26,70, 50,46, 70,25, 80,6],   // per gems bucket 0-12, 13-24, 25-36, 37+: % of slots rolled CLEAR, FLUSH (the rest FREE)
  CURVE_MIX: [['1x5',108],['3x3',105],['2x3',101],['L4',80],['1x4',72],['L5',60],['2x2',52],['S4',38],['T4',24],['1x3',23],['1x1',17],['L3',10],['1x2',5]],   // the study's shape counts (rotations pooled; its 3 diagonals have no shape here)
  CURVE_SMALL: [5,6,12,21],   // % of pieces of 3 cells or fewer, per gems bucket (scales the small shapes of CURVE_MIX)
  CURVE_MULTI:  2,       // a CLEAR piece's odds go with (1 + lines its best drop clears) to this power (big multi-line drops)
  CURVE_DENSE:  1,       // a FLUSH piece's odds go with e^(this x its best flush spot's density: nearly-done lines gained, less half the new lines it opens)
  CURVE_HEAT:   0.5,     // the luck dial: how far the slow random walk `heat` (-1..1) shifts the table (0 = the table alone)
  CURVE_GIVE:   0,       // generosity: added to every bucket's CLEAR share (taken from FLUSH and FREE), -0.3..0.3
  CURVE_TWINS:  0.11,    // odds the tray dealt on an emptied board is three of one big piece
  CURVE_EASE:   0.75,    // share of 8 person-like plays (personPlays) that must get all three pieces down, else the pieces are re-picked (0 = off)

  // difficulty wave (Adventure only since plan 6.1: its levels and stars are calibrated on it)
  TENSION_UP:    0.10,   // added each placement that clears nothing (slower build = calm stretches before help arrives)
  TENSION_DRIFT: 0.07,   // extra rise when the board is getting cramped
  TENSION_DOWN:  0.30,   // subtracted when you clear (a clear releases the tension — the wave's downswing)
  CANDIDATES:    36,   // random hands tried per tray before settling
  NODE_BUDGET:   2600,   // search cap per hand (raise = smarter, slower)
  SWEEP_COOLDOWN: 3,    // trays that must pass before another sweep hand
  SINGLE_WEIGHT: 0.35,   // multiplier on the 1-cell piece (density bias otherwise floods the tray with them)
  EARLY_TRAYS:   4,      // opening trays that favor stackable pieces (bars and rectangles)
  OPENING_SWEEP_CHANCE: 0.125, // plan 6.0: odds an opening has no scattered gems, so its first clear can sweep (~1 in 8)
  OPENING_LIGHT: 0.6,    // plan 7.2: odds an opening is light (3-8 loose gems, nothing near complete)
  OPENING_GIFT:  0.25,   // plan 7.2: odds it is a gift (one obvious clear, sometimes a sweep); the rest (~15%) are busy (the 6.0 opening)
  EARLY_AWKWARD: 0.15,   // weight multiplier for non-rectangles during those trays
  PAIR_CHANCE:   0.7,    // odds a tray carries a partner for an awkward piece (L/J/T/S/Z) from the previous tray
  TIDY:          2.0,    // how much hand choice favors a compact board (0 = ignore; higher = flatter, fewer holes)
  SWEEP_MIN: 6, SWEEP_MAX: 30,  // gem count range where a sweep is plausible

  // scoring
  LINE_POINTS: 10*SCORE_SCALE, COMBO_STEP: 0.5,
  COMBO_CARRY: true,     // (round 6) Endless and Daily: the combo survives drops that clear nothing while the player clears again within COMBO_GRACE drops (the study's streak)
  COMBO_GRACE: 3,        //   ...drops in a row without a clear that end the streak
  SWEEP_BONUS: 300*SCORE_SCALE, SWEEP_PER_GEM: 25*SCORE_SCALE,

  // golden hand: a bonus tray that multiplies the points it earns
  GOLDEN_COMBO:    5,    // a combo this high (or higher) queues one for the next tray (so does a clean sweep)
  GOLDEN_CHANCE:   0.03, // random roll after every tray
  GOLDEN_COOLDOWN: 12,   // trays that must pass before another golden hand
  GOLDEN_MULT:     3,    // multiplier when the player finds it: clears at least (planned lines - 1), min 1 (a planned sweep: 3+ lines)
  GOLDEN_MIN_LINES:3,    // a jackpot-style golden hand must offer at least this many lines (a planned sweep always qualifies)
  GOLDEN_PARTIAL:  2,    // consolation multiplier for any other clear during the hand; a miss costs nothing

  MAX_RESCUES: 1,        // rescues one run gets: one, offered on the game-over card (plan 7.1; rescueAllowed is the single gate, the ad hook)
  RESCUE_FLOOR: 300*SCORE_SCALE,     // offer a rescue only above this score...
  RESCUE_BEST_FRAC: 0.5, // ...or above this fraction of the player's best
  SHARDS: 8, SHAKE: 1.0, SPARKLE_RATE: 620,
  // juice — the feel layer (all toggleable from the Admin panel)
  FX_CHUNKS:      true,   // cleared gems burst outward as whole blocks (not slivers), away from where you placed
  FX_SCORE_ORBS:  true,   // (combo BIG_COMBO+) every cleared gem sends a glowing orb to the score, which bumps when they land
  FX_LAND_BUMP:   true,   // a placed piece thumps in (quick squash + ring) instead of appearing
  FX_PICKUP_GROW: false,  // on: a picked-up piece grows to board size over a few frames instead of snapping. Off with the new drag (B); the classic drag (A) turns it on
  FX_LINE_PREVIEW:true,   // lines the held piece would clear light up in its colour
  FX_MAGNET:      false,  // on: the held piece seats into its landing slot and hops cell to cell. Off (default): it glides with the finger and a ghost marks the slot
  GHOST_ALPHA:    0.6,    // how solid the landing ghost is (the "snap" the player sees on the board while the piece glides)
  MAGNET_REACH:   1.0,    // the slot is the nearest valid spot within this many cells of the floating piece, per axis; none in reach = no slot, release returns it (classic drag: 0.75)
  MAGNET_HOLD:    0.05,   // hysteresis: the current slot is kept until the piece is this much farther out than REACH (or this much nearer another slot)
  // ── the drag: the new drag (B) for everyone; Settings > "Classic drag" brings back the drag as it was (A). FEEL lists the only four values that differ ──
  FEEL_LAB:       (()=>{ try{ return localStorage.getItem('crumble.feellab')==='1'; }catch(e){ return false; } })(),  // the hidden test panel (five taps on the Settings note) and the local drag log. Off on every install until fifteen quick taps on that note turn it on for this phone (fifteen more turn it off); the log never leaves the phone
  FEEL_PRESET:    'B',    // 'B' = the new drag (default), 'A' = the classic drag (setFeel() in game.js copies FEEL[preset] over the four keys; the four below are B's)
  DRAG_REL:       true,   // touch and pen: the piece jumps to a fixed home above its tray slot, then moves DRAG_GAIN times as far as the finger does. A mouse keeps MOUSE_LIFT
  DRAG_GAIN:      2.0,    // (drag speed) the relative drag only: the piece travels this many times the finger's move, like a pointer's sensitivity (1 = as far as the finger, the drag as it was). The player picks 1, 1.5, 2 or 2.5 in Settings > Drag speed (DRAG_GAINS in ui.js). Never the mouse or the classic drag
  TAP_GUARD:      0.25,   // cells the finger must travel (straight line from touchdown) before a relative drag can have a landing slot (guess; taps went back on the phone)
  HOME_Y_OFF:     0.07,   // the home's centre is this many cells below the board's bottom edge (measured from reference recordings)
  DRAG_OX_MAX:    1.35,   // most the home may sit sideways from the touchdown, in cells (guess; just over the slot's half width of 1.333, so only an empty-slot handoff is clamped)
  DRAG_OY_MIN:    1.2,    // the home sits at least this many cells above the touchdown (guess)
  DRAG_OY_MAX:    5.75,   // ...and at most this many (ceiling for tall 0-inset layouts; on a phone, dragOyMax() in game.js further caps it so a low press can still pull a 1-row piece off row 7 above Hb)
  GHOST_STYLE:    'gem',  // 'gem' (the ghost as it was) | 'matte' (a flat tinted shape with an outline)
  GHOST_MATTE_ALPHA: 0.75,// how solid the matte ghost is (guess)
  BUILD_SHA:      'dev',  // npm run build:www writes the commit here, for the drag log's header
  GUIDE:          1.0,    // how much hand choice favours pieces that clear something RIGHT NOW, no sequence needed (0 = off)
  OBVIOUS:        12,     // plan 3.4: score per piece in a hand with an OBVIOUS clear (a 5-7/8 full line with one plain gap it drops into); 0 = off
  OBVIOUS_MAX:    2,      // ...counted for at most this many pieces: one or two easy moves a tray, not three (every tray a gift is too much)
  ALT:            0.5,    // plan 3.4: score per legal spot (up to 8) for the hand's smallest piece of 2+ cells: room to put the awkward one
  CLEAR_STYLE:    'crumble', // (7.5) 'crumble': a crack ripples along the line from the piece and each gem breaks into four pieces of itself that fall off the screen; 'squash': the line collapses to a glowing bar and is gone in ~100 ms (the study's beat); 'burst': blocks fly out
  CLEAR_BLINK:    0,      // frames the whole line flashes white before it goes (0 = instant, like the study)
  CRUMBLE_STAGGER:0.4,    // (7.5) crumble only: frames between one gem's crack and the next along the line, out from the placed piece (~7 ms; was 0.75)
  CLEAR_STAGGER:  0.35,   // frames of delay per cell of distance from the placed piece (the collapse ripples outward)
  FX_NARROW_ESCAPE: true, // (6.3) a short flourish when a clear lifts the player out of the edge / a recovery
  FX_PIECE_COLOR_CLEAR: true, // (D) a cleared line turns the colour of the piece that cleared it and breaks in that colour
  FX_ONE_VOICE:   true,   // (A) one headline at a time: praise or COMBO n, then COLOR GONE, then a banner, each with the board to itself
  PRAISE_WORDS:   false,  // (voice) the praise words on the board after a clear (GOOD!, NICE!, GREAT! ...). Off: Crumb is the one voice; the bursts and the big tiers' stings stay
  FX_HERO_STAMP:  true,
  FX_SWEEP_SHOW:  true,   // (B) a clean sweep is a ~2 s show: the board floods with gems and drains, two crumbs cheer SWEEP ×N, then the new world (sky / look) arrives
  SWEEP_SHOW_LEN: 118,    // (B) frames from the last gem breaking to the new world   // (C) a big moment stamps a little crumb on each gem of the piece that made it
  FX_CELL_TAGS:   true,   // a little point value appears on every cleared cell
  FX_COMBO_SLAM:  true,   // (combo BIG_COMBO+) headline "COMBO n" slams in on every consecutive clear, with fireworks
  COLOR_GONE_BONUS: 60*SCORE_SCALE,   // points per colour wiped off the board by a clear ("COLOR GONE!")

  // Bonus trays (plan 6.2, replaces the old bonus round). Clears fill a small meter; when it is full the next BONUS_TRAYS
  // trays pay x BONUS_MULT automatically. Dealing is untouched: the bonus only multiplies points.
  BONUS_METER:    10,     // meter to fill: each clear adds its lines, plus 1 per combo step above the first (at most BONUS_COMBO_MAX)
  BONUS_COMBO_MAX: 2,     // most extra meter one clear can add for its combo
  BONUS_TRAYS:    3,      // trays the bonus lasts
  BONUS_MULT:     2,      // score multiplier while it lasts
  BIG_CAP:        4,      // the crowded-board small-piece bias stops growing past this many cells, so 5-9 cell pieces keep coming
  // star gem (4.5b): a single-cell piece that clears its whole row and column. Dealt only when a cross is worth it.
  STAR_MIN:      9,      // a star is dealt only if some empty cell's row + column would clear at least this many gems
  STAR_CHANCE:   0.15,   // odds per eligible tray (the board qualifies, specialOk(), cooldown over)
  STAR_COOL:     8,      // trays after a star is dealt before the next may be
  STAR_COMBO:    6,      // a combo this high (or higher) guarantees one in the next eligible tray
  STAR_PER_GEM:  14*SCORE_SCALE,     // points per gem cleared (x the combo factor); never less than the line formula
  STAR_CHARGE:   8,      // frames the star charges before its beams fire (drop to empty board, charge included, stays under ~600 ms)
  STAR_STAGGER:  0.7,    // frames of delay per cell of distance for its cross to go white-hot

  // the specials, one switch each (plan 4.5). Each comes back on once it has been rebuilt to be a real highlight:
  // All four specials are back (bonus trays 6.2, star 4.5b, golden hand 4.5c, transformations-as-achievements 4.5d). special(name) reads these.
  SPECIALS: {bonus:true, star:true, golden:true, transform:true},
  SPECIAL_FROM_TRAY: 6,  // no special before this tray number (plan 3.1: the opening is calm); see specialOk()
  BIG_COMBO: 3,          // the loud celebration (COMBO slam, score orbs, COLOR GONE band, fireworks, punch zoom) starts at this combo; every clear below it is calm: a squash, point tags and one praise word

  MOUSE_LIFT:    0.15,   // (C2) the lift for a mouse drag (a cursor is a point, not a thumb); touch and pen use LIFT
  SLOT_TICK_MS:  40,     // (C1) at most one selection tick this often as the landing cell changes (app only)
  PICKUP_GROW:   0.5,    // (speed) share of the pickup grow + lift per frame: 0.5 = 2 frames (~33 ms). Was 0.2 (5 frames), the piece trailed the thumb
  SCORE_COUNT:   0.25,   // (speed) share of the gap the score counts up each frame: done in ~300 ms. Was 0.09 (~1 s)
  LIFT:          1.0,    // cells between the finger and the bottom edge of the dragged piece (same gap for every piece height)
  SMALL_BIAS:    3.0,    // density bias in weightedShape: higher = fewer big pieces as the board fills
  TIER_SOLVABLE: 0.0,    // (Adventure; Endless and Daily use the 6.1 phases) tension above this deals 'solvable' hands (2+ lines); at 0 there are no 'honest' hands — every tray can clear
  TIER_JACKPOT:  0.30,   // ...above this 'jackpot' hands (3+ lines)
  TIER_SWEEP:    0.85,   // ...above this a planned clean sweep (when off cooldown)

  // transformations — achievement-triggered event looks (own world + own tile skin), temporary
  TRANSFORM_PLACEMENTS: 9,     // how many placements one lasts
  TRANSFORM_MULT:       1,     // score multiplier while active. (voice) Was 1.5: a third multiplier beside the x2 bonus and the streak; the looks stay as pure celebration. At 1 no copy shows a multiplier
  TRANSFORM_COOLDOWN:   8,     // trays that must pass after one ends before another can start
  TRANSFORM_COMBO:      5,     // the combo that earns Volcano
  TRANSFORM_STAR_GEMS:  10,    // a star clearing at least this many gems earns Starfield (STAR_MIN is 9)
  FX_TRANSFORM_MOMENT:  true,  // the achievement card + sting (reduced motion: card and flip only)

  // event screen effects — each independently toggleable; none may ever draw over live board gems
  FX_COMBO_GLOW:     true,   // screen-edge glow in the combo colour, intensifying with the streak
  FX_GOLDEN_FANFARE: true,   // (4.5c) golden hand: planned-line glow, arrival sequence, completion celebration
  FX_GOLD_TINT:      true,   // faint full-screen gold wash while a golden hand is live
  FX_SWEEP_FX:       true,   // full-screen colour wash + confetti on a clean sweep
  FX_PRESSURE_SCREEN: true, // (6.6) Endless/Daily: sky wash, vignette, board rim and tray band follow the room and phase (Adventure keeps the tension border)
  FX_TENSION_BORDER: true,   // board border glow: calm (cool) -> warm as tension rises
  FX_STAR_BURST:     true,   // star gem: beam through it in the tray, hint ring on the best cell, charge + beams + sparkles on the clear
  FX_PUNCH_ZOOM:     true,   // (combo BIG_COMBO+) brief 2-3% punch zoom
  FX_COMBO_FIRE:     true,   // (7.5d) from combo BIG_COMBO the board rim burns (hotter each step), the dragged piece sheds embers, the tray glows; a miss snuffs it in a puff
  FX_CHASE:          true,   // (7.5e) Endless: a bar under the score fills toward the player's best ("N to beat" near the end); passing it jumps the journey sky a stage
  CHASE_NEAR:        .75,    // (7.5e) from this share of the player's best the "N to beat" shows
  CHASE_HOT:         .9,     // (7.5e) from this share the bar glows
  CHASE_SKY_MIN:     500*SCORE_SCALE,    // (7.5e) a best below this beats with the banner only, so a tiny early best does not skip dawn
  FX_MASCOT:         true,   // (7.5f) a cookie crumb on the board's top-left corner: nods/hops/smirks on clears, sweats when it is tight, faints on game over (js/mascot.js)
  FX_CRUMB_TOY:      true,   // (toy) the crumb can be grabbed and flicked: it flies, bounces, lands dizzy, sulks if overdone (js/crumbtoy.js)
  CRUMB_CANNON:      true,   // (toy) Endless: a streak of CANNON_COMBO charges the crumb; thrown charged, it breaks the gems it flies over
  CANNON_COMBO:      5,      // (toy) the streak that charges it (once per streak)
  CANNON_MAX:        10,     // (toy) gems one cannonball can break ...
  CANNON_GROW:       3,      // ... plus this many per combo step past CANNON_COMBO while it waits charged ...
  CANNON_MAX_TOP:    28,     // ... up to this
  CANNON_BIG:        1.45,   // (toy) how big a charged crumb is (it swells part of the way there as the streak builds) ...
  CANNON_BIG_STEP:   .08,    // ... plus this per combo step past CANNON_COMBO ...
  CANNON_BIG_TOP:    1.85,   // ... up to this
  CANNON_KEEP:       .93,    // (toy) share of its speed left after each bite (however many gems were in it)
  CANNON_REACH:      1.15,   // (toy) its bite, as a share of its drawn size: every gem its body covers breaks, so a bigger crumb cuts a wider path
  CANNON_SAVE:       true,   // (toy) out of room with a charged crumb: the run holds for one cannonball instead of ending (the last chance)
  CANNON_BOUNCES:    2,      // (toy) while still hot it bounces this many times off the bottom of the board instead of dropping through
  CANNON_PER_GEM:    10*SCORE_SCALE,   // (toy) points per gem it breaks
  CANNON_DEFLATE:    true,   // (stakes) the streak dies while it is charged: it keeps the charge but loses the growth (toy.pow back to 0, "pffft")
  CANNON_SLING:      true,   // (stakes) a charged crumb is a slingshot: pull it back and let go; it flies the other way (a fast flick still works)
  SLING_SCALE:       22,     // (stakes) launch speed, px/s per px of pull ...
  SLING_MIN:         22,     // ... a pull shorter than this (px) is a tap: the hint, no shot ...
  SLING_QUICK_MS:    250,    // ... only a swipe quicker than this (touch to lift, and fast) is a flick; a longer pull is always the slingshot ...
  SLING_MAX:         140,    // ... and the band stretches no further than this (px), so the fastest shot is SLING_SCALE x SLING_MAX
  FX_SPUTTER:        true,   // (stakes) a carried streak close to dying shows it: the fire drops a notch, then gutters to embers on its last life, with a tick
  FX_CRUMB_TALK:     true,   // (talk) the crumb's bubble and signs: snark when the player is away, dithers or misses; credit when the player does something good (js/crumbsay.js)
  TALK_GAP:          9000,   // (talk) ms between ordinary lines, so it never chatters
  TALK_MS:           2600,   // (talk) ms a line stays up
  TALK_IDLE_MS:      20000,  // (talk) ms without a touch before the first sign; the second comes at 2.4x, sleep at 4.5x
  TALK_COMBO:        4,      // (talk) from this streak (every other step) it remarks on the combo
  TALK_DRY:          7,      // (talk) drops in a row without a clear before "bold strategy."
  TALK_DITHER:       3,      // (talk) pieces picked up and put back in a row before "any day now."
  TALK_TWO:          .3,     // (voice) with the praise words off: odds he remarks on a 2-line clear (only when the talk gap allows)
  CH_PACE:           true,   // (pace) a friend's Challenge link with their pace: their mark on the bar, ahead/behind in the HUD, two crumb lines (js/challenge.js; links carry the pace either way)
  DARES:             true,   // (dares) Endless: the crumb dares the player's once a run; beating it pays a cookie into the jar (js/dares.js). Needs the mascot
  DARE_MAX:          3,      // (dares) dares a run at most: each one beaten brings the next, harder one
  DARE_SAY_MS:       4200,   // (dares) ms a dare's line stays up (an ordinary line: TALK_MS)
  DARE_NEXT_MS:      2200,   // (dares) ms after one is beaten before the next is issued (it still waits for a quiet board)
  DARE_TIERS:        [[.6,.35,.05],[.2,.55,.25],[.1,.35,.55]],   // (dares) odds of easy / medium / hard for the run's 1st, 2nd, 3rd dare
  DARE_FADE:         .35,    // (dares) a dare the player has beaten n times is picked 1/(1+DARE_FADE*n) as often
  BAKE:              true,   // (pay) Endless, Daily, Challenge: cleared lines bake cookies into the jar, and the game-over card shows the oven (js/pay.js)
  BAKE_FIRST:        10,     // (pay) lines for the first cookie ever: one game's worth, so the idea lands at once
  BAKE_STEP:         10,     // (pay) lines more for each cookie after it
  BAKE_MAX:          50,     // (pay) lines a cookie never costs more than, so a long-time player still bakes one in a run
  BAKE_HOP:          true,   // (pay) a cookie baked with no jar on screen (a new player's first games, Daily, Challenge) pops out of the clear and hops into Crumb; off: it lands unseen
  PAY_FIRST:         true,   // (pay) the guided first game pays like any run once its lessons are over, and its card shows the payout; off: nothing bakes in it and its card has none
  PAY_POINT:         true,   // (pay) a tap on the card's hat row opens the closet at that hat, ready to buy if the player can afford it; off: at the top of the list
  GOAL_PAY:          true,   // (pay) a goal reached pays cookies: 1 each for a family's first two rungs, 2 for the next two... (js/goals.js)
  GOAL_PAY_MAX:      3,      // (pay) cookies a rung pays at most
  COOKIE:            true,   // (cookie) Endless: now and then a cookie lands on a gem; clear it in time and Crumb eats it, one into the jar (js/cookie.js). Needs the mascot and the dares
  COOKIE_ODDS:       .3,     // (cookie) the roll at a new tray, once the gates below allow one
  COOKIE_GAP:        6,      // (cookie) trays after one leaves (eaten or stale) before the next can land
  COOKIE_START:      4,      // (cookie) none in a run's first this-many trays
  COOKIE_MIN_GEMS:   8,      // (cookie) only on a board with at least this many gems
  COOKIE_RUN_MAX:    3,      // (cookie) eaten this many in a run and no more land
  COOKIE_TRAYS:      3,      // (cookie) full trays it stays; a bite each tray shows the time left
  COOKIE_LINE:       [3,6],  // (cookie) it prefers a gem whose fullest line holds this many gems (a little work, not a gift)
  GIFT:              true,   // (gift) Crumb's daily present on the home screen's logo, and the holiday items it brings (js/gift.js): a reason to open the game today
  GIFT_STEPS:        [1,3,7],   // (gift) the days in a row each further cookie starts at: 1 cookie from day 1, 2 from day 3, 3 from day 7
  GIFT_NEXT:         true,   // (gift) once today's present is opened, the home card's row (best, streak) also says what tomorrow's holds, "🎁 +2 tomorrow", where it fits on the one line
  GIFT_POINT:        true,   // (gift) the game-over card's Home button shows the wrapped box while a present waits on the home screen
  GEM_SHOP:          true,   // (gem looks) Crumb's closet also has the gem looks, and sells three for cookies (js/closet.js closetGems; the looks: SKINS with a `price`). Off: no Gems section, and a priced look the player does not have is listed nowhere
  DAILY_HAT_HINT:    true,   // (top tier) until today's board is started, the Daily tile names the next of the closet's Daily hats: "Sun hat 1/3 days"
  HOME_SIMPLE:       false,  // (simple home) the home cards show the big button, the Bakery, the Daily once a game is finished, the closet and More, which opens the rest (js/home.js). Settings > Look > Advanced, saved `hs`; ?home=4 / ?home=9 in the URL: on / off for this visit only
  WEEK_HAT:          true,   // (weekly hat) the closet's Head row opens with a hat that is for sale this week only, Monday to Sunday, one of eight in turn (js/closet.js); off: only the ones already bought exist
  TILT:              false,  // (toy) with motion allowed, leaning the phone rolls the crumb along the board's rim (and leans Avalanche and Bakery gravity). Off until the player switches it on in Settings; a saved choice is kept
  TILT_FLIP:         false,  // (toy) if the crumb rolls uphill on some device, flip the sign
  TILT_DEAD:         .07,    // (toy) lean (share of gravity, ~4 degrees) the phone forgives before the crumb moves
  TILT_PUSH:         1.1,    // (toy) how hard the lean pushes it along the rim, in gravities
  TOY_GRAVITY:       2600,   // (toy) px/s^2
  TOY_BOUNCE:        .62,    // (toy) speed kept by a bounce off a wall
  TOY_MAX_SPEED:     3200,   // (toy) fastest throw, px/s
  TOY_FLICK_MS:      80,     // (toy) the finger's speed at the lift is read over its last this-many ms (none in that time: it was resting)
  TOY_FLICK_MIN:     140,    // (toy) slower than this at release is a put-down, not a throw
  TOY_REST_V:        260,    // (toy) landing slower than this stays down
  TOY_RIM_DRAG:      2.2,    // (toy) rolling friction on the rim, 1/s
  TOY_DIZZY_V:       1500,   // (toy) a throw this fast (or 3+ bounces) lands dizzy
  TOY_DIZZY_MS:      1500,   // (toy) how long the spiral eyes last
  TOY_SULK_N:        5,      // (toy) this many throws within TOY_SULK_MS and it sulks
  TOY_SULK_MS:       14000,
  TOY_SULK_HOLD:     6000,   // (toy) how long the sulk lasts
  TOY_BACK_MS:       560,    // (toy) the hop from the floor back to the rim
  REPORT_CARD:       true,   // (report) Endless game-over card: a grade (D .. A+, never an F) stamped beside the sky line and one line from Crumb (flow.js reportGrade)
  REPORT_W:          [45,25,15,10,5],   // (report) points of the 0-100 mark: score vs the player's best before the run, sky stop, best combo, sweeps, dares beaten + cookies eaten
  REPORT_TOP:        [1,5,12,3,3],      // (report) ... each part is full at: (score: the player's best), stop 5 (Space), combo 12, 3 sweeps, 3 dares + cookies
  REPORT_CUTS:       [0,25,35,45,55,65,75,84,92],   // (report) the mark each grade starts at: D, C, C+, B-, B, B+, A-, A, A+. A new best is never below A- (REPORT_CUTS[6])
  REPORT_FIRST_MIN:  45,     // (report) a first game's mark is never below this (45: B-), and Crumb has a line of his own for it (rcFirst); 0: graded like before, a typical one a D
  OVER_CLOSE:        .1,     // (over) Endless game-over card: a run within this share of the player's best reads "So close!"
  REPORT_CANNON:     10,     // (report) gems one cannonball must break for "that cannonball carried you."
  QUIET_START:       true,   // (quiet) Endless: until the second sky stop (Day) no Volcano or other transformation, no cannonball charge and no bonus meter (hidden); the combo, fire, sweeps, Avalanche, dares and the cookie are as ever (game.js quietNow)
  INTRO_BY_GAMES:    true,   // (top tier) Endless brings its systems in by finished games, not inside one run: game 1 is the board, combos, the sky and Crumb
  INTRO_DARES:       2,      // ...Crumb's dares and the cookie on the board from the 3rd game (2 finished)
  INTRO_GIFTS:       1,      // ...sky gifts from the 2nd game (1 finished)
  INTRO_CANNON:      4,      // ...the cannonball charge from the 5th game (the crumb is a toy before that)
  INTRO_AVA_STOP:    3,      // ...Avalanche once a run has reached Golden hour (stats.farStop is stop + 1)
  SLUNG_QUIET:       true,   // (top tier) after the player's first slingshot, a charged Crumb glows without the "PULL ME BACK!" words (the last chance keeps them)
  TALK_TRAYS:        3,      // (top tier) Crumb's own lines (not the forced ones: game over, the toy's moments, idle signs) at most once per this many trays, and never mid-streak
  ONE_EVENT:         true,   // (top tier) at most one board event per clear: a new look (transform), an Avalanche or the crumb's cannon charge. Later ones wait (the charge comes on the next clear) or are not rolled (Avalanche); nothing earned is lost
  SKY_GIFT:          true,   // (sky) Endless and Daily: now and then a flyer crosses the sky over the board; a tap pays a cookie (js/skygift.js)
  SKY_GIFT_FIRST:    [30,60],   // ...seconds of active play before a run's first one: late enough that the run has settled
  SKY_GIFT_GAP:      [100,180], // ...and between later ones: rare enough to stay a surprise
  SKY_GIFT_IDLE:     10,     // ...the seconds only count while the last touch is this fresh, so none crosses an unattended phone
  SKY_GIFT_MS:       5500,   // ...one crossing: time to look up from the tray and still catch it
  SKY_GIFT_BAND:     30,     // ...points of free sky it needs between the HUD and the board; smaller than this it would be a blob (a home-button iPhone with the dare chip up leaves about 34)
  SKY_GIFT_GOLD:     8,      // ...one in this many is golden
  SKY_GIFT_GOLD_PAYS:3,      // ...and pays this many cookies
  AVALANCHE:         true,   // (Avalanche) Endless: a clear deep in a streak may bring the whole board down; rows that fill clear and it falls again (js/avalanche.js). On by default since 2026-11-14
  AVA_COMBO:         4,      // (Avalanche) the streak it can start from
  AVA_CHANCE:        .3,     // (Avalanche) odds at AVA_COMBO ...
  AVA_STEP:          .1,     // ... plus this per combo step above it ...
  AVA_MAX:           .7,     // ... up to this. A roll, never a rule
  AVA_MIN_MOVE:      6,      // (Avalanche) only when at least this many gems would fall
  AVA_G:             .028,   // (Avalanche) gravity, cells per frame squared
  AVA_LEAD:          4,      // (Avalanche) frames after the clear's own pop before the rumble
  AVA_RUMBLE:        8,      // (Avalanche) frames the board shakes before it lets go
  AVA_BEAT:          6,      // (Avalanche) frames a landed row waits before it breaks
  AVA_GAP:           10,     // (Avalanche) frames between a chain clear and the next fall
  AVA_PRESS_ENDS:    true,   // (top tier) a press on the tray while the board is falling ends the picture at once and picks the piece up (the grid is already settled): no felt lock
  AVA_LEAN:          true,   // (Avalanche) with tilt live, a leaned phone sends the gems to the low wall and full columns clear (else it falls down)
  AVA_LEAN_MIN:      .3,     // (Avalanche) the lean that counts, share of gravity (.3 = about 17 degrees; held in the hand reads under ~.15, a deliberate 25 degree lean ~.42)
  LONELY:            false,  // (lonely) Endless: after a drop that clears, every gem left with no gem beside it crumbles (js/avalanche.js lonelyCrumble). A trial: off by default
  LONELY_POINTS:     5*SCORE_SCALE,   // (lonely) points per crumbled gem (never a combo step)
  LONELY_LAG:        8,      // (lonely) frames after the clear's last pop (or the chain's last landing) before the lonely gems break
  FX_TIMELAPSE:      true,   // (7.5g) the run's boards are recorded (capped, in the run save) and replay on the game-over card (js/timelapse.js)
  FX_ANTICIPATION:   true,   // (7.5c) while the player drags a piece near a landing that completes a line, that line's gems shiver and a glint runs along it
  ANTIC_REACH:       2.5,    // (7.5c) cells from a completing landing where the shiver starts; it peaks as the piece arrives
  ANTIC_SHIVER:      1.2,    // (7.5c) most the gems move, in px (reduced motion: no movement, a steady soft glow)

  // sound — variant + volume for the two most-heard effects, set on the settings panel
  SND_SET:        'original',   // everything but pickup/place: 'original' | 'strings' | 'steel' (recorded) | 'bells' (synth)
  SND_PICKUP:     'soft',     // 'original' | 'slide' | 'soft' | 'swish' (recorded) | 'off'
  SND_PLACE:      'drop',     // 'original' | 'drop' | 'wood' | 'soft' (recorded) | 'off'
  JOURNEY_SKY:    true,       // (7.5b) Endless/Daily: the sky travels dawn -> day -> golden hour -> night -> aurora -> space (Settings -> Look, Advanced)
  JOURNEY_AT:     [0,2000,6000,12000,20000,30000].map(n=>n*SCORE_SCALE),   // score where each journey stage starts; every clean sweep also jumps one stage. (sky bite) Was 500..10000 when a game scored ~3500; with the carrying combo and the avalanche a person-like player makes ~3000 points a tray, so the old stops all passed by tray ~35. Now Space is ~tray 70-100 of a good game (sooner with sweeps)
  JOURNEY_WAIT:   30,         // frames after a deal (or a sweep's confetti) before a stage change starts, so it never lands on a clear
  GC_DAILY_BOARD: false,      // Game Center: send the Daily score to the recurring 'crumble.daily' leaderboard. Off for 1.0: Apple's age rating
                              // counts a ranked event that recurs every 24 hours as a frequent contest (13+). Held back to 1.1; the Daily mode
                              // itself is unchanged. tools/gc-setup.mjs reads this too and skips the Daily board while it is false
  HAPTICS:        true,       // (5.1) the iPhone app buzzes on pickup, place, clears, combos (js/native.js); the web build has nothing to buzz
  HAP_CLEAR_GAP:  75,         // ms between a line clear's HEAVY pulses (one per line), so a clear is felt apart from a placement's single thump; over the 35 ms anti-stutter guard
  HAP_CLEAR_MAX:  3,          // ...at most this many pulses, however many lines go
  HAP_AFTER_PLACE:90,         // ms at least from a placement's thump to its clear's first pulse (later if the clear's beat is later), so the two are felt as two
  HAP_RUMBLE:     110,        // ms of continuous rumble that closes a big combo (BIG_COMBO+), a gap after its last pulse
  HAP_SWEEP_RUMBLE:220,       // ms of rumble that ends a clean sweep
  HAP_RICH:       true,       // (feel) in the app, play each moment with its own strength and sharpness through the app's haptics plugin; false (or a phone that cannot): the stock taps
  HAP_GAIN:       1,          // ...every strength times this (0.5 half as strong; capped at full strength)
  HAP_RUMBLE_LONG:1.4,        // ...a closing rumble fades out, so it runs this many times HAP_RUMBLE / HAP_SWEEP_RUMBLE
  HAP_AVA_MS:     260,        // ...the Avalanche lets go with a low rolling rumble this long instead of one pulse
  MUSIC:          true,       // (6.8) calm background music (Settings -> Sound); its own switch, independent of Sound effects
  MUSIC_PICK:     'shuffle', // (7.4) 'shuffle' or a MUSIC_TRACKS id (js/music.js); Off is the switch above
  MUSIC_VOL:      .5,         // 0..1; the music is quiet at .5 on purpose
  MUSIC_ROTATE:   180,        // (8.5) Shuffle: seconds on one loop before it crossfades to another at the loop's end (0 = only on a new game)
  SND_PICKUP_VOL: 1,
  SND_PLACE_VOL:  1,
  PHONE_SPEAKER:  false,      // synth sounds only: cut the bass a phone speaker can't play (it just distorts)

  // frame budget (plan 2.2): the phone should never show a frame over FRAME_BUDGET_MS during a clear
  FRAME_BUDGET_MS: 20,   // a frame slower than this counts as long (the ?dev overlay counts them) and shrinks the particle budget
  PARTICLE_CAP:   260,   // most effect particles alive at once (fireworks, specks, dust, confetti); scaled down while frames run long
  DEAL_SLICE_MS:  12,    // ms of tray dealing per frame after a drop (never inside the clear's first one). (speed) Was 4: a deal is ~2 ms (9 ms on a
                         // hard tray), so 12 finishes almost every deal in one frame; 4 ms slices tied to slow frames left the tray empty for 150-800 ms
  // (8.5) frame pacing, for battery and heat: full speed only while something moves fast (see frameGap in draw.js)
  FRAME_PACING:   true,  // off = redraw the whole screen every frame, as before
  FRAME_FULL_MS:  2500,  // full speed for this long after any touch (and after a deal, a score or the run's state changes)
  FRAME_DOZE_MS:  20000, // then 30 frames a second; after this long with no touch, 15

  // (1.1 D) the guided first game: a brand-new player's first three trays are hand-built lessons (js/guide.js)
  GUIDED_START:   true,  // off = a new player opens like everyone else (was GUIDE, which also named the dealing weight above and overwrote it)
  GUIDE_HINT_MS:  6000,  // a lesson's target cells pulse after this long with no piece picked up
  GUIDE_WAIT:     20,    // frames between a lesson's last drop and the next board (the clear plays out first)

  // (bakery) Crumb's Bakery, the Lab's merge-drop game (js/bakery.js). Units are the jar's inside: 390 wide, 507 tall
  BK_GRAVITY:     2600,  // units/s^2 (a treat falls the jar's height in about 0.6 s)
  BK_BOUNCE:      .15,   // restitution of a hard hit (a slow touch never bounces)
  BK_FRICTION:    .35,   // friction between treats and on the glass: turns sliding into rolling
  BK_ROLL:        1.6,   // rolling resistance (per second, while touching): a rolling treat comes to rest
  BK_GROW_MS:     120,   // a freshly baked treat grows from the old size to its own over this long (pushes, never launches)
  BK_MERGE_COOL_MS: 80,  // a new treat cannot bake again for this long, so a chain reads as separate beats
  BK_CHAIN_MS:    900,   // a merge within this long of the last one extends the chain (x2, x3 ... x8 on the points)
  BK_LINE_MS:     2000,  // a settled treat above the dashed line this long ends the run
  BK_DROP_MS:     400,   // from a drop until the next treat pops into Crumb's hands
  BK_WEIGHTS:     [30,28,22,13,7],   // odds of each treat he is handed (Crumb, Gumdrop, Macaron, Cookie, Donut)
  BK_TILT:        true,  // with the crumb toy's tilt on (and Reduce Motion off) gravity leans with the phone
  BK_TILT_MAX:    .25,   // most sideways pull, share of gravity
  BK_SHAKE_PTS:   3000,  // one more shake for every this many points (a run starts with one)
  BK_SHAKE_MAX:   3,     // most shakes held at once
  BK_CRUMBLE_PTS: 2000,  // two Party cakes crumble: this times the chain multiplier
  BK_TALK_GAP:    3500,  // ms between Crumb's lines in the Bakery (a bigger moment may cut in)
  BK_DPR:         3,     // the Bakery's canvas and treat sprites: device pixels, capped here

  SHOW_TENSION: false    // debug readout; off for the player (Admin can turn it on)
};
// The four values in which the new drag (B, the default) differs from the classic drag (A, a Settings switch). Nothing else differs.
// B's home spot, full size on the first frame and reach of 1.0 were measured from reference recordings; TAP_GUARD is a guess.
const FEEL={
  A:{DRAG_REL:false, FX_PICKUP_GROW:true,  MAGNET_REACH:0.75, TAP_GUARD:0},
  B:{DRAG_REL:true,  FX_PICKUP_GROW:false, MAGNET_REACH:1.0,  TAP_GUARD:0.25}
};
