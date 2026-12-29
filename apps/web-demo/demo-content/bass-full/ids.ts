export const S4 = "bass-s4";
export const S6 = "bass-s6";
export const S7 = "bass-s7";
export const S8 = "bass-s8";
export const SPANNER = "spanner";
export const SANDWICH = "sandwich";
// Var501 lets objects be taken when Jobsworth has left the sector. The temporary alarm also gets him out of the workshop: its implementation comes
// with the bay/lift of block 2.
export const JOBS_AWAY = "jobs.away";
export const CUPBOARD_OPEN = "workshop.cupboardOpen";
export const LATHE_ON = "workshop.latheOn";
export const LASER_ON = "workshop.laserOn";
export const ALARM_ACTIVE = "alarm.active";
export const ALARM_PHASE = "alarm.phase";
export const ALARM_READY = "alarm.jobsReady";

// ── Bloque 2: transportador, ascensor y horno ──
export const S3 = "bass-s3";
export const CARD = "card";
export const SHADES = "shades";
/** A job Joey accepts in a conversation and does when it ends: "repair" | "slot". */
export const JOEY_MISSION = "joey.mission";
export const LOADER_ALIVE = "loader.alive";
/** Stage of the transporter's cycle (LOADER_LOGIC); 0, stopped. */
export const LOADER_PHASE = "loader.phase";
/** The lift is down (`lift_moving`): the hole can be used. */
export const LIFT_MOVING = "lift.moving";
export const LIFT_RUN = "lift.run";
export const LIFT_NEAR = "lift.near";
export const LIFT_FAR = "lift.far";
export const LIFT_BARREL = "lift.barrel";
export const SLIDE = "furnace.slide";
/** Joey in the furnace: no value (upstairs) | "flying" | "here". */
export const JOEY_FURNACE = "furnace.joey";
/** `joey_text` in the furnace: 4 just arrived, 5 blocked by the shock, 6 afterwards. */
export const JOEY_STAGE = "furnace.joeyStage";
export const LOW_LIFT = "furnace.lift";
export const EYE_OPEN = "furnace.eyeOpen";
export const BOLT = "furnace.bolt";
/** Door of the furnace: no value (closed) | "opening" | "open". */
export const FURNACE_DOOR = "furnace.door";
export const REICH = "furnace.reich";
export const REICH_SHOT = "furnace.shot";
export const BODY = "furnace.body";
/** Foster has already talked to Reich: track 4 plays, and then there is silence until the next room. */
export const REICH_MUSIC = "furnace.reichMusic";
/** The scene of the slot is on: restoring halfway undoes it. */
export const FURNACE_SCENE = "furnace.scene";

// ── Bloque 3: pasarela ──
/** Stretch of stairs Foster is on: "up1" | "up2" | "down1" | "down2". */
export const STAIRS = "walkway.stairs";
/** Foster is going up or down: on restoring halfway, they are left standing on the walkway. */
export const CLIMBING = "walkway.climbing";
/** Joey's flight behind Foster: "start" and then each sequence. */
export const JOEY_CLIMB = "walkway.joeyClimb";
/** Joey is already upstairs (`joey_section` = 2) and does not go back to the furnace. */
export const JOEY_UP = "walkway.joey";
/** Foster knows that the lift does not work (`seen_dis_lift`). */
export const LIFT_DEAD = "walkway.liftDead";

// ── Block 3b: Skorl, power plant and lobby ──
export const S5 = "bass-s5";
export const S9 = "bass-s9";
export const S18 = "bass-s18";
export const PUTTY = "putty";
export const BULB = "bulb";
/** Steam pressure (`steam_flag`): no value | "low" (one button pressed) | "burst" (both: it bursts). */
export const STEAM = "power.steam";
/** Safety nuts loosened with the spanner. */
export const LEFT_NUT = "power.leftNut";
export const RIGHT_NUT = "power.rightNut";
/** Joey pressing his button: "push" | "unpush". */
export const JOEY_PUSH = "power.joeyPush";
/** Gordon has left the power plant (`monitor_watching`): the panel can be touched. */
export const GORDON_GONE = "power.gordonGone";
/** He is back in his chair (`gordon_back`). */
export const GORDON_BACK = "power.gordonBack";
/** Gordon's trip to the lobby and back: no value (sitting) or a stage of `gordonRoutine`. */
export const GORDON_TRIP = "power.gordonTrip";
export const GORDON_AWAKE = "power.gordonAwake";
/** Socket (`panel_flag`): without its bulb and, on top of that, with the putty on. */
export const BULB_OUT = "power.bulbOut";
export const PUTTY_IN = "power.puttyIn";
export const POWER_OFF = "power.switchOff";
/** Door of the electrical cabinet: "blast" while it bursts | "open". */
export const POWER_DOOR = "power.door";
export const MOTOR_OFF = "power.motorOff";
/** The lift of screen 7 has power (`lift_power`). */
export const LIFT_POWER = "power.lift";
/** A death under way: "blowoff" (power plant) | "scandie" (lobby). */
export const FOSTER_DEATH = "death.scene";
export const SCANNING = "lobby.scanning";
/** Norville has already accepted the card (`scan_talk` = 69): the next use is deadly. */
export const CARD_PASSED = "lobby.cardPassed";
