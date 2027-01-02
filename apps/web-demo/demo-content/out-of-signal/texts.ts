/** Every word of the game, in Spanish. The story is Codex's: `docs/design/fuera-de-senal/guion.md`. */
export const TEXTS: Record<string, string> = {
  // What can be touched.
  crank: "Manivela", "key-box": "Cajetín", "archive-door": "Archivo", exit: "Salida", television: "Monitor", intercom: "Interfono",
  viewer: "Visor", "dial-0": "Primer selector", "dial-1": "Segundo selector", "dial-2": "Tercer selector", check: "Comprobar", cabinet: "Armario de bobinas", shelves: "Estanterías", "to-lobby": "Vestíbulo", "control-door": "Control", "old-screen": "Pantalla",
  spindle: "Magnetófono", routing: "Retorno / local", stop: "Detener", wall: "Monitores", "to-archive": "Retorno", plate: "Placa",
  key: "Llave del archivo", reel: "Bobina",
  "key.look": "ARCHIVO. Todavía está caliente.", "reel.look": "La etiqueta dice: TURNO DE VERA.",

  // The lobby.
  "intro.name": "No recuerdo mi nombre.", "intro.cut": "Solo tengo que cortar la emisión.", "intro.echo": "Solo tengo que cortar la emisión.", "intro.nobody": "No he pulsado nada.",
  "intercom.static": "[Estática. Alguien respira, o es el cable.]",
  "crank.before": "Una manivela. Al menos esto no necesita corriente.", "crank.memory": "Mis manos recuerdan esto.", "crank.after": "La emergencia sigue alimentando el archivo.",
  "box.shut": "El pestillo es eléctrico.", "box.key": "La llave del archivo. Todavía está caliente.", "box.empty": "Vacío.",
  "archive.shut": "Cerrado. ARCHIVO, dice la placa.", "archive.open": "Ha cedido.",
  "exit.shut": "El cerrojo depende de la emisión. Qué instalación más absurda.", "exit.now": "Ahora sí.",
  "tv.lobby": "La silla está vacía. Aquí, al menos.", "tv.off": "Apagado. Por fin.",

  // The archive.
  "archive.dust": "Nadie ha quitado el polvo de las cintas.", "archive.chairs": "De las sillas, sí.",
  "viewer.arrow": "Tres dibujos. La flecha marca dónde empieza.", "viewer.order": "Silla. Ojo. Puerta. En ese orden.", "viewer.fourth": "Ahí, fuera de la tira. Otra silla. Eso no estaba.",
  "dial.same": "Son los mismos símbolos del negativo.", "dial.done": "Ya está. No hace falta tocarlo más.",
  "check.wrong": "No coincide con la secuencia del visor.", "check.right": "Algo se ha soltado en el armario. Y en la puerta.",
  "cabinet.shut": "VALIDAR SECUENCIA: BOBINA / ACCESO CONTROL.", "cabinet.name": "Vera. Ese es mi nombre.", "cabinet.closed-it": "Yo cerré este archivo.", "cabinet.empty": "El hueco tiene la forma exacta de la bobina.",
  "shelves.look": "Años de emisiones. Ninguna etiqueta es de después del cierre.", "screen.look": "Retransmite esta misma sala. Con retraso.",
  "control.shut": "Bloqueada. El cable viene del armario.",

  // The control room.
  "control.spins": "La cinta sigue girando. Aunque no hay ninguna puesta.",
  "spindle.missing": "La bobina del archivo debe ir aquí.", "tape.key": "La llave todavía está caliente.", "tape.closed": "Yo cerré este archivo.", "tape.turn": "Ahora voy a darme la vuelta.", "tape.no": "No.", "spindle.quiet": "Ya no me devuelve la voz.",
  "plate.look": "«EL RETORNO REPITE LO ÚLTIMO QUE OYE.»",
  "routing.local": "El cable del retorno se ha apagado.", "routing.return": "El retorno vuelve a escuchar.", "routing.stuck": "Se queda en LOCAL. Donde debe.",
  "stop.again": "El retorno vuelve a ponerla en marcha.", "stop.silence": "Silencio.", "stop.shift": "Recuerdo el último turno. La última voz era la mía.", "stop.waiting": "Ahora recuerdo a quién estaba esperando.",
  "wall.her": "Esa soy yo. En el vestíbulo, junto a la salida.", "wall.here": "Pero yo estoy aquí.", "wall.chair": "Una silla vacía.",

  // Who speaks.
  "who.voice": "VOZ", "who.vera": "VERA", "who.intercom": "INTERFONO", "who.tape": "CINTA",

  // The end, and the menus.
  "end.1": "La estación dejó de emitir a las 03:17.", "end.2": "La llamada de mantenimiento se registró a las 03:18.",
  "ui.title": "Fuera de señal", "ui.new": "Empezar", "ui.continue": "Continuar", "ui.settings": "Opciones", "ui.back": "Volver", "ui.paused": "Pausa", "ui.quit": "Salir al inicio", "ui.menu": "Pausa", "ui.names": "Ver qué se puede tocar", "ui.inventory": "Lo que llevas",
  "ui.text-size": "Tamaño del texto", "ui.normal": "Normal", "ui.large": "Grande", "ui.huge": "Enorme", "ui.glitch": "Interferencia", "ui.glitch.full": "Entera", "ui.glitch.soft": "Suave", "ui.glitch.none": "Ninguna", "ui.director": "La cámara se acerca sola", "ui.full-screen": "Pantalla completa",
  "ui.credits": "Figura y movimientos: Quaternius (CC0). Hecho con Point & Click Engine.", "ui.end": "Volver al inicio",
  "ui.hint": "Arrastra para mirar alrededor. Rueda o dos dedos, para acercarte.",
};
