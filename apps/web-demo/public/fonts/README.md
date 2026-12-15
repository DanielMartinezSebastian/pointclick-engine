# Fuente de los bocadillos

`NotoSans-Regular.ttf`, copia sin modificar de Noto Sans Regular (569.208 bytes).

- [Fuente oficial](https://github.com/notofonts/noto-fonts/blob/main/hinted/ttf/NotoSans/NotoSans-Regular.ttf).
- [Licencia original](https://raw.githubusercontent.com/notofonts/noto-fonts/main/LICENSE),
  incluida íntegra en `LICENSE-NotoSans.txt` (SIL OFL 1.1).
- Descargada el 2026-12-15.
- SHA-256: `b85c38ecea8a7cfb39c24e395a4007474fa5a4fc864f6ee33309eb4948d232d5`.

SpeechBubble la solicita por `/fonts/NotoSans-Regular.ttf`. El host debe servir
esa URL del mismo origen; la demo lo hace mediante `public/fonts/`.
No se modifica la configuración del viewport ni la configuración global de Troika.

La cobertura de la copia se comprueba para ASCII, español e inglés, signos
españoles, comillas angulares y puntos suspensivos. Troika busca fallback Unicode
en su CDN cuando una fuente no contiene un carácter: antes de añadir otros
alfabetos o símbolos a un bocadillo, amplía la cobertura local y ejecuta
`npm run smoke:offline-font` con el servidor en marcha. Esta copia no pretende
cubrir todos los alfabetos ni emoji.
