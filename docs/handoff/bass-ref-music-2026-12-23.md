# BASS: música conectada

Fecha: 2026-12-23. La comparación visual queda aparcada por indicación del usuario.
Tras esa indicación no se han hecho nuevas capturas ni comparaciones con el original.

## Resultado

Anchor y Travelco usan la canción 2 del banco musical 3 (`60212`), elegida por los scripts
originales de entrada de ambas salas. El archivo reproducible es:

`apps/web-demo/public/assets/demos/bass-ref/sfx/section-3-music-2.ogg`

Está ignorado por git, junto con el resto del arte. Es Vorbis estéreo a 44,1 kHz, dura
105,56 segundos y ocupa aproximadamente 1,4 MB.

Las notas y su temporización proceden del secuenciador original. La instrumentación se ha
sintetizado en General MIDI con FluidSynth 2.6.4 y el banco local de Windows `gm.dls`.
No es una grabación de la salida AdLib ni una reproducción idéntica a un Roland MT-32.

## Conversión reproducible fuera de git

`C:\COMPARTIDO\bass-ref-local\tools\music-midi.mjs` interpreta el banco original y genera
SMF con los mapeos de instrumentos y velocidades de ScummVM. Conserva sus eventos a 50 Hz,
incluidos cambios de tempo, controles, notas y bucles. La canción tiene siete canales.

El conversor produce dos vueltas completas; todos los canales repiten a los 105580 ms y
211140 ms. Se sintetizan ambas y se recorta la segunda vuelta, de 105,56 segundos, para
conservar el estado de notas y reverberación al comienzo del archivo en bucle.

```powershell
node C:/COMPARTIDO/bass-ref-local/tools/music-midi.mjs C:/COMPARTIDO/bass-ref-local/bass-dl/bass-cd-1.2 C:/COMPARTIDO/bass-ref-local/sky-src C:/COMPARTIDO/bass-ref-local/music 3 2
```

Renderizado: FluidSynth con `-ni -r 44100 -g 0.6 -F <salida.wav>`, seguido por
`C:/Windows/System32/drivers/gm.dls` y el MIDI. Después, FFmpeg:

```powershell
ffmpeg -i <salida.wav> -ss 105.58 -t 105.56 -c:a libvorbis -q:a 5 <salida.ogg>
```

Las fuentes auxiliares, FluidSynth portátil, MIDI, metadatos, WAV y OGG se conservan en
`bass-ref-local`. El conversor y los recursos no se publican en el repositorio.

Referencias del formato: [GmChannel](https://github.com/scummvm/scummvm/blob/master/engines/sky/music/gmchannel.cpp),
[MusicBase](https://github.com/scummvm/scummvm/blob/master/engines/sky/music/musicbase.cpp),
[GmMusic](https://github.com/scummvm/scummvm/blob/master/engines/sky/music/gmmusic.cpp).

## Integración y verificación

- Ambas escenas declaran la misma pista mediante `music`, con continuidad entre salas.
- La demo crea un `WebAudioAdapter` por sesión y lo destruye al desmontarse.
- El adaptador escucha el desbloqueo en captura: cerrar el bocadillo inicial también inicia
  el audio, aunque el canvas consuma el gesto. `dispose()` elimina esos oyentes y descarta
  reproducciones pendientes.
- Tests específicos: **16 pasan** (8 del contenido de BASS y 8 del adaptador de audio).
- Lint de los archivos modificados: pasa.
- `npm run typecheck`: pasa.
- Build de la aplicación: pasa con red disponible para descargar las fuentes de Google.
- Chromium, **7 comprobaciones** sin capturas: espera el primer gesto, una sola reproducción,
  duración correcta, paso a Travelco, continuidad sin reinicio, repetición al terminar y
  ausencia de errores de página o consola. Solo hay una llamada a `play()` para la música,
  incluso tras cambiar de sala y cruzar el final del archivo.

El script de audio y su registro están en `output/bass-ref/music-smoke.mjs` y
`music-validation.json`; se preservan también en `bass-ref-local/validation`.

Sigue pendiente la comparación dinámica con ScummVM, aplazada por el usuario.
Los fallos globales de `forest-lib.test.mjs` y del smoke de la aventura principal ya
documentados no forman parte de esta continuación.
