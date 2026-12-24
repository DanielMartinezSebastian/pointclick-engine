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
