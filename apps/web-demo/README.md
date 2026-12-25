# Demo y herramientas del Point & Click Game Engine

Aplicación Next.js que integra core y renderer R3F, aventuras de ejemplo, laboratorios y editor.
El paquete es privado (`0.1.0`); **su publicación está aplazada** mientras continúa la ampliación
de la demo. Las versiones de core/renderer se preparan por separado.

- [Inventario de rutas, editor y estado de BASS](../../docs/capabilities/demo.md)
- [Todas las capacidades del motor](../../docs/capabilities/README.md)
- [Integración de los paquetes](../../docs/LIBRARY_CONSUMPTION_GUIDE.md)
- [Editor de escenas](../../docs/authoring/08-scene-editor.md)
- [Seguimiento BASS](../../docs/handoff/bass-full-progress.md)

## Desarrollo

Desde la raíz del monorepo:

```powershell
npm.cmd ci
npm.cmd run dev
# Con herramientas de debug:
npm.cmd run dev:debug
```

`predev` compila los paquetes; después de cambiar core/renderer, ejecutar
`npm.cmd run build:packages` para renovar `dist`. El servidor de otra sesión no debe pararse ni
reutilizarse para una actualización paralela: usar checkout, dependencias y puerto propios.

```powershell
npm.cmd test -w apps/web-demo
npm.cmd run lint -w apps/web-demo
npm.cmd run build -w apps/web-demo
# Con un servidor local propio y los recursos instalados:
npm.cmd run smoke
```

Los smokes específicos están en `e2e/`. Un build no acredita un recorrido completo de BASS.
Los recursos originales ignorados por git requieren copia local; herramientas y datos persistentes:
`C:/COMPARTIDO/bass-ref-local/`. Revisar licencias de arte, audio y fuentes antes de distribuir.
La licencia MIT del motor no se extiende automáticamente a los assets de las demostraciones.
