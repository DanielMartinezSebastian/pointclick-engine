// Everything that is read, in both languages. The keys are those of the content.
export type Lang = "es" | "en";
export const LANGS: readonly Lang[] = ["es", "en"];

const TEXTS = {
  // The pier
  "pier.zzz": ["Zzz… tornillo… zzz…", "Zzz… screw… zzz…"],
  "pier.wake": ["¿Eh? ¿Una sirena?", "Huh? A ship's horn?"],
  "pier.ship": ["Un barco. Y va derecho a las rocas.", "A ship. Heading straight for the rocks."],
  "pier.dark": ["¡El faro está apagado! Cuarenta años en vela… y hoy me quedo dormido.", "The lighthouse is dark! Forty years awake… and tonight I doze off."],
  "pier.go": ["Aguanta, barco. ¡Ya voy!", "Hold on, ship. I'm coming!"],
  "pier.crate": ["Mi caja. La mejor siesta de la costa.", "My crate. Best nap on the coast."],
  "pier.gap": ["Faltan tablones. Con un poco de carrerilla…", "Missing planks. With a bit of a run-up…"],
  "pier.jumped": ["¡Todavía sé saltar!", "I've still got it!"],
  "pier.boat": ["Se acerca. Y no ve nada.", "It's getting closer. And it can't see a thing."],
  "pier.barrel": ["Suena a hueco. Y a lata.", "Sounds hollow. And a bit tinny."],
  "pier.oil": ["¡Una aceitera! A mi cuello le va a encantar.", "An oil can! My neck is going to love this."],
  "pier.dent": ["Un barril con una abolladura nueva. Perdón, barril.", "A barrel with a new dent. Sorry, barrel."],
  "pier.rusty": ["Oxidada. Somos de la misma quinta.", "Rusted shut. We must be the same age."],
  "pier.oiled": ["Un poco para la puerta… y un poco para mí.", "Some for the door… and some for me."],
  // The engine room
  "room.enter": ["La sala de máquinas. Qué silencio. Antes ronroneaba.", "The engine room. So quiet. It used to purr."],
  "room.dead": ["El generador no arranca. No le llega corriente del cuadro.", "The generator won't start. Nothing's coming from the fuse box."],
  "room.fuse": ["Falta el fusible. Sin fusible no hay luz.", "The fuse is gone. No fuse, no light."],
  "room.fits": ["Encaja. Gracias, radio.", "It fits. Thank you, radio."],
  "box.shut": ["Cerrado. A ver ese pestillo…", "Closed. Let's see about that latch…"],
  "box.here": ["Aquí va el fusible.", "This is where the fuse goes."],
  "room.fused": ["El fusible está en su sitio.", "The fuse is where it should be."],
  "room.cough": ["Tose. Hay que insistir.", "It coughed. It needs convincing."],
  "room.purr": ["¡Ronronea!", "It's purring!"],
  "room.running": ["Música para mis tornillos.", "Music to my screws."],
  "room.stairs": ["Arriba solo hay una lámpara apagada. Primero, la corriente.", "There's only a dead lamp up there. Power first."],
  "room.outside": ["Fuera solo hay agua. Y prisa.", "Nothing out there but water. And no time."],
  "room.stool": ["El taburete del farero. Se jubiló. Yo no supe cómo se hacía.", "The keeper's stool. He retired. I never learned how."],
  "room.silent": ["Ya no dice nada. Ahora me toca hablar a mí.", "It has gone quiet. Now it's my turn to speak."],
  "radio.call": ["…faro, faro, aquí la Golondrina. ¿Hay alguien?", "…lighthouse, lighthouse, this is the Swallow. Anyone there?"],
  "radio.why": ["¡Por fin una voz! No vemos las rocas. ¿Por qué estáis a oscuras?", "A voice, at last! We can't see the rocks. Why are you dark?"],
  "radio.asleep": ["Cuarenta años en vela y te duermes hoy. Qué puntería, faro.", "Forty years awake and you pick tonight. Great timing, lighthouse."],
  "radio.missing": ["¿Y no tienes otro?", "Don't you have another one?"],
  "radio.stay": ["Date prisa. Y no cortes: se pasa menos miedo oyendo a alguien.", "Hurry. And stay on: it's less frightening when you can hear someone."],
  "radio.again": ["Sigo aquí, faro. Las rocas también.", "Still here, lighthouse. So are the rocks."],
  "radio.only": ["Capitana… el único fusible que queda es el de esta radio.", "Captain… the only fuse left is the one in this radio."],
  "radio.goodbye": ["Entonces dejaré de oírte.", "Then I won't hear you any more."],
  "radio.do-it": ["Eso vale más. Adelante, faro. Te estaré mirando.", "That's better. Go on, lighthouse. I'll be watching."],
  "say.here": ["Aquí el faro. La oigo.", "Lighthouse here. I hear you."],
  "say.robot": ["Soy el robot de mantenimiento.", "I'm the maintenance robot."],
  "say.asleep": ["Me he quedado dormido.", "I fell asleep."],
  "say.missing": ["Falta un fusible.", "A fuse is missing."],
  "say.working": ["Estoy en ello.", "I'm on it."],
  "say.see": ["Sí. Pero me verá.", "Yes. But you'll see me."],
  "say.look": ["Déjeme buscar otro.", "Let me look for another."],
  // The lantern room
  "top.enter": ["Hola, preciosa. Te he echado de menos.", "Hello, beautiful. I've missed you."],
  "top.lens": ["Novecientos prismas. Los limpio de uno en uno.", "Nine hundred prisms. I polish them one by one."],
  "top.ship": ["Ahí está la Golondrina. Demasiado cerca.", "There's the Swallow. Far too close."],
  "top.hatch": ["No pienso bajar sin encenderla.", "I'm not going down until she's lit."],
  "top.come-on": ["Vamos… vamos…", "Come on… come on…"],
  "top.now": ["¡Que VAMOS!", "Come ON!"],
  "top.light": ["¡Luz!", "Light!"],
  "top.turns": ["Está virando. ¡Nos ha visto!", "She's turning. She's seen us!"],
  "top.signals": ["Hace señales con el farol. Punto, raya…", "She's signalling with a lamp. Dot, dash…"],
  "top.thanks": ["Dice «gracias».", "It says “thank you”."],
  "top.awake": ["Buen viaje, capitana. Esta noche no me duermo.", "Safe journey, captain. I won't fall asleep tonight."],
  // Names of what can be touched
  "name.crate": ["Caja", "Crate"], "name.gap": ["Saltar el hueco", "Jump the gap"], "name.boat": ["Barco", "Ship"], "name.barrel": ["Barril", "Barrel"], "name.door": ["Puerta del faro", "Lighthouse door"],
  "name.outside": ["Salida", "Way out"], "name.generator": ["Generador", "Generator"], "name.fusebox": ["Cuadro de fusibles", "Fuse box"], "name.clips": ["Portafusibles", "Fuse holder"], "name.back": ["Volver", "Back"], "name.latch": ["Abrir el cuadro", "Open the box"], "name.radio": ["Radio", "Radio"], "name.stool": ["Taburete", "Stool"], "name.stairs": ["Escalera", "Stairs"],
  "name.hatch": ["Escalera", "Stairs"], "name.lens": ["Lente", "Lens"], "name.lever": ["Telégrafo", "Telegraph"], "name.window": ["Mar", "Sea"],
  "name.oil": ["Aceitera", "Oil can"], "name.fuse": ["Fusible", "Fuse"],
  "scene.pier": ["El embarcadero", "The pier"], "scene.engine-room": ["La sala de máquinas", "The engine room"], "scene.fuse-box": ["El cuadro de fusibles", "The fuse box"], "scene.lantern-room": ["La linterna", "The lantern room"],
} as const satisfies Record<string, readonly [string, string]>;

export type TextKey = keyof typeof TEXTS;
export const textOf = (key: TextKey, lang: Lang): string => TEXTS[key][LANGS.indexOf(lang)]!;
/** For `registerDictionaries`. */
export const DICTIONARIES = Object.fromEntries(LANGS.map((lang) => [lang, Object.fromEntries((Object.keys(TEXTS) as TextKey[]).map((key) => [key, { phrases: [textOf(key, lang)] }]))]));
