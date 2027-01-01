// Everything that is read, in both languages. The keys are those of the content.
import { getDictionary } from "@pointclick-engine/engine-core/advanced";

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
  "top.awake": ["Buen viaje, capitana.", "Safe journey, captain."],
  "top.free": ["Ya puedo volver a dormir. Basta con bajar… pero qué vistas.", "I can go back to sleep now. I only have to go down… but what a view."],
  "top.view": ["El mar entero, y solo para mí.", "The whole sea, all to myself."],
  "top.view-more": ["Allá va, dando la vuelta. Cuarenta años y no me canso.", "There it goes, all the way round. Forty years, and I never tire of it."],
  "top.shines": ["Novecientos prismas, y todos despiertos.", "Nine hundred prisms, and all of them awake."],
  "top.bell": ["Para la niebla. Y para avisar de que la cena está lista.", "For the fog. And for telling everyone that dinner is ready."],
  "top.near": ["La Golondrina. Desde aquí se le cuentan los remiendos de las velas.", "The Swallow. You can count the patches on her sails from here."],
  "top.far": ["Ya solo es una lucecita. Va contenta.", "She's just a little light now. A happy one."],
  "top.sleep": ["Buenas noches, preciosa. Quédate tú despierta.", "Good night, beautiful. You stay awake for me."],
  // From the window
  "look.moon": ["La otra luz. Nunca se apaga, pero tampoco gira.", "The other light. It never goes out, but it doesn't turn either."],
  "look.stacks": ["Las Tres Hermanas. Los barcos las temen. Yo les doy las buenas noches.", "The Three Sisters. Ships fear them. I say good night to them."],
  "look.rocks": ["Ahí acaba la tierra. Y ahí empiezo yo.", "That is where the land ends. And where I begin."],
  // What he carries
  "hint.oil": ["Unas gotas en las bisagras, y esa puerta cantará.", "A few drops on the hinges, and that door will sing."],
  "hint.oil.far": ["La puerta oxidada está al otro lado del hueco.", "The rusty door is on the other side of the gap."],
  "hint.fuse": ["El corazón de la radio. Su sitio está en el cuadro de fusibles.", "The heart of the radio. It belongs in the fuse box."],
  "hint.fuse.open": ["Primero, abrir el cuadro.", "First, open the box."],
  "hint.fuse.here": ["Justo aquí, entre las dos pinzas.", "Right here, between the two clips."],
  // Names of what can be touched
  "name.crate": ["Caja", "Crate"], "name.gap": ["Saltar el hueco", "Jump the gap"], "name.boat": ["Barco", "Ship"], "name.barrel": ["Barril", "Barrel"], "name.door": ["Puerta del faro", "Lighthouse door"],
  "name.outside": ["Salida", "Way out"], "name.generator": ["Generador", "Generator"], "name.fusebox": ["Cuadro de fusibles", "Fuse box"], "name.clips": ["Portafusibles", "Fuse holder"], "name.back": ["Volver", "Back"], "name.latch": ["Abrir el cuadro", "Open the box"], "name.radio": ["Radio", "Radio"], "name.stool": ["Taburete", "Stool"], "name.stairs": ["Escalera", "Stairs"],
  "name.open-door": ["Abrir la puerta", "Open the door"], "name.close-door": ["Cerrar la puerta", "Close the door"],
  "name.hatch": ["Escalera", "Stairs"], "name.bell": ["Campana", "Bell"], "name.telescope": ["Telescopio", "Telescope"], "name.bed": ["Bajar a dormir", "Go down to sleep"], "name.lens": ["Lente", "Lens"], "name.lever": ["Telégrafo", "Telegraph"], "name.window": ["Mar", "Sea"],
  "name.moon": ["Luna", "Moon"], "name.stacks": ["Farallones", "Sea stacks"], "name.rocks": ["Acantilado", "Headland"],
  "name.oil": ["Aceitera", "Oil can"], "name.fuse": ["Fusible", "Fuse"],
  "scene.lookout": ["El mar desde el faro", "The sea from the lighthouse"], "scene.pier": ["El embarcadero", "The pier"], "scene.engine-room": ["La sala de máquinas", "The engine room"], "scene.fuse-box": ["El cuadro de fusibles", "The fuse box"], "scene.lantern-room": ["La linterna", "The lantern room"],
} as const satisfies Record<string, readonly [string, string]>;

export type TextKey = keyof typeof TEXTS;
/** What is written here, or what the editor has put in its place. Something new that has no words yet says its key. */
export const textOf = (key: TextKey | (string & {}), lang: Lang): string => getDictionary(lang)?.[key]?.phrases[0] ?? (TEXTS as Record<string, readonly string[]>)[key]?.[LANGS.indexOf(lang)] ?? key;
/** For `registerDictionaries`. */
export const DICTIONARIES = Object.fromEntries(LANGS.map((lang) => [lang, Object.fromEntries((Object.keys(TEXTS) as TextKey[]).map((key) => [key, { phrases: [textOf(key, lang)] }]))]));
