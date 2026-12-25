export const S4 = "bass-s4";
export const S6 = "bass-s6";
export const S7 = "bass-s7";
export const S8 = "bass-s8";
export const SPANNER = "spanner";
export const SANDWICH = "sandwich";
// Var501 permite coger objetos cuando Jobsworth ya abandonó el sector. La alarma temporal
// también lo saca del taller: su implementación llegará con la nave/ascensor del bloque 2.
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
/** Trabajo que Joey acepta en una conversación y hace al terminarla: "repair" | "slot". */
export const JOEY_MISSION = "joey.mission";
export const LOADER_ALIVE = "loader.alive";
/** Etapa del ciclo del transportador (LOADER_LOGIC); 0, parado. */
export const LOADER_PHASE = "loader.phase";
/** El ascensor está abajo (`lift_moving`): se puede usar el agujero. */
export const LIFT_MOVING = "lift.moving";
export const LIFT_RUN = "lift.run";
export const LIFT_NEAR = "lift.near";
export const LIFT_FAR = "lift.far";
export const LIFT_BARREL = "lift.barrel";
export const SLIDE = "furnace.slide";
/** Joey en el horno: sin valor (arriba) | "flying" | "here". */
export const JOEY_FURNACE = "furnace.joey";
/** `joey_text` en el horno: 4 recién llegado, 5 bloqueado por el susto, 6 después. */
export const JOEY_STAGE = "furnace.joeyStage";
export const LOW_LIFT = "furnace.lift";
export const EYE_OPEN = "furnace.eyeOpen";
export const BOLT = "furnace.bolt";
/** Puerta del horno: sin valor (cerrada) | "opening" | "open". */
export const FURNACE_DOOR = "furnace.door";
export const REICH = "furnace.reich";
export const REICH_SHOT = "furnace.shot";
export const BODY = "furnace.body";
/** Foster ya ha hablado con Reich: suena la pista 4 y después hay silencio hasta la sala siguiente. */
export const REICH_MUSIC = "furnace.reichMusic";
/** La escena de la ranura está en curso: al restaurar a medias, se deshace. */
export const FURNACE_SCENE = "furnace.scene";

// ── Bloque 3: pasarela ──
/** Tramo de escalera que recorre Foster: "up1" | "up2" | "down1" | "down2". */
export const STAIRS = "walkway.stairs";
/** Foster está subiendo o bajando: al restaurar a medias, se deja en pie en la pasarela. */
export const CLIMBING = "walkway.climbing";
/** Vuelo de Joey detrás de Foster: "start" y después cada secuencia. */
export const JOEY_CLIMB = "walkway.joeyClimb";
/** Joey ya está arriba (`joey_section` = 2) y no vuelve al horno. */
export const JOEY_UP = "walkway.joey";
/** Foster sabe que el ascensor no funciona (`seen_dis_lift`). */
export const LIFT_DEAD = "walkway.liftDead";

// ── Bloque 3b: Skorl, planta motriz y vestíbulo ──
export const S5 = "bass-s5";
export const S9 = "bass-s9";
export const S18 = "bass-s18";
export const PUTTY = "putty";
export const BULB = "bulb";
/** Presión del vapor (`steam_flag`): sin valor | "low" (un botón pulsado) | "burst" (los dos: revienta). */
export const STEAM = "power.steam";
/** Tuercas de seguridad aflojadas con la llave. */
export const LEFT_NUT = "power.leftNut";
export const RIGHT_NUT = "power.rightNut";
/** Joey pulsando su botón: "push" | "unpush". */
export const JOEY_PUSH = "power.joeyPush";
/** Gordon ya ha salido de la planta motriz (`monitor_watching`): se puede tocar el panel. */
export const GORDON_GONE = "power.gordonGone";
/** Ha vuelto a su silla (`gordon_back`). */
export const GORDON_BACK = "power.gordonBack";
/** Viaje de Gordon al vestíbulo y vuelta: sin valor (sentado) o una etapa de `gordonRoutine`. */
export const GORDON_TRIP = "power.gordonTrip";
export const GORDON_AWAKE = "power.gordonAwake";
/** Casquillo (`panel_flag`): sin bombilla y, sobre eso, con la masilla puesta. */
export const BULB_OUT = "power.bulbOut";
export const PUTTY_IN = "power.puttyIn";
export const POWER_OFF = "power.switchOff";
/** Puerta del armario eléctrico: "blast" mientras revienta | "open". */
export const POWER_DOOR = "power.door";
export const MOTOR_OFF = "power.motorOff";
/** El ascensor de la pantalla 7 tiene corriente (`lift_power`). */
export const LIFT_POWER = "power.lift";
/** Muerte en curso: "blowoff" (planta motriz) | "scandie" (vestíbulo). */
export const FOSTER_DEATH = "death.scene";
export const SCANNING = "lobby.scanning";
/** Norville ya ha dado por buena la tarjeta (`scan_talk` = 69): el siguiente uso es mortal. */
export const CARD_PASSED = "lobby.cardPassed";
