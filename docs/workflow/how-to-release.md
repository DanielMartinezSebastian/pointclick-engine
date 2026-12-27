# Preparar y publicar una versión

Paquetes: `@pointclick-engine/engine-core` y `@pointclick-engine/engine-renderer-r3f`.
Versionado coordinado durante 0.x: [ADR-0007](../decisions/0007-release-strategy.md).
Una versión en `package.json` no implica que ya exista en npm.

## Preparación local

1. Elegir un commit de base e identificar cambios ajenos. Si hay otra sesión activa, usar un
   worktree separado. No detener su servidor ni compartir sus outputs `dist`/`.next`.
2. Actualizar ambas versiones, `VERSION`/`RENDERER_VERSION`, dependencia del renderer sobre core
   y `package-lock.json`. Mantener sus rangos coordinados, por ejemplo core `^0.7.0`.
3. Escribir changelogs, migración, README y ficha de validación. Distinguir preparación de publicación.
4. Instalar dependencias en el entorno aislado y compilar los paquetes. La demo consume `dist`:
   tras tocar paquetes se necesita `npm run build:packages` antes de probar una demo.

```powershell
npm.cmd ci
npm.cmd run build:packages
npm.cmd test -w packages/engine-core
npm.cmd test -w packages/engine-renderer-r3f
npm.cmd pack --dry-run --json -w packages/engine-core -w packages/engine-renderer-r3f
```

Revisar el tarball: exports, declaraciones, README, LICENSE y CHANGELOG; sin tests, secretos,
contenido de la aplicación o recursos del juego. Comprobar tamaños sin confundir el paquete
comprimido con el bundle web o con el peso total de la aventura y sus assets.

## Gate de integración antes de publicar

- Ejecutar lint, tests y build completos en un checkout que tenga la aplicación y recursos necesarios.
- `npm run smoke:consumer`: instala los tarballs en un proyecto vacío con los peers declarados, compila y juega.
  El ejemplo mínimo del monorepo por sí solo puede ocultar dependencias no declaradas.
- Comprobar cada subpath público, tipos y versión exportada. Si se declara soporte Node ESM directo,
  probar importación nativa: no basta con que Vitest o un bundler resuelva imports sin extensión.
- Ejecutar los smokes de integración afectados en un servidor propio y puerto separado.
- Registrar resultados, límites y errores pendientes en la ficha de versión. Resolver o delimitar
  explícitamente los bloqueos; no etiquetar ni publicar un candidato con validación incompleta.

La publicación de la demo es una entrega independiente. Si está aplazada, no desplegarla para
acompañar automáticamente a la versión npm. Validar los paquetes no exige cambiar su versión privada.

## Commit y publicación autorizada

Preparar el diff revisable y añadir **solo las rutas de la actualización**. Evitar `git add -A`
en un árbol compartido o con contenido ajeno. No crear un tag final antes de cerrar los gates.

Cuando la publicación esté autorizada y la ficha esté aprobada:

```powershell
npm.cmd whoami
# La cuenta debe tener permisos sobre @pointclick-engine.
git tag -a v0.7.0 -m "Release v0.7.0"
# Push de la rama y del tag según el flujo acordado del repositorio.
npm.cmd publish --workspace packages/engine-core --access public
npm.cmd publish --workspace packages/engine-renderer-r3f --access public
npm.cmd view @pointclick-engine/engine-core@0.7.0 version
npm.cmd view @pointclick-engine/engine-renderer-r3f@0.7.0 version
```

Publicar primero core, porque el renderer depende de él. Si solo se publica uno, registrar el
estado y completar la pareja antes de anunciarla. No repetir una publicación que ya tuvo éxito.
Errores de permisos: revisar acceso al scope correcto. 2FA: seguir el flujo de autenticación de npm;
no guardar tokens ni códigos en documentación. Versión existente: elegir otra, no sobreescribirla.

## Correcciones posteriores

Una versión publicada es inmutable. Preparar un patch para una corrección compatible y, cuando
corresponda, deprecar la versión defectuosa con un mensaje que indique la alternativa válida.
Los cambios incompatibles durante 0.x requieren minor y guía de migración. Evitar `unpublish`
como mecanismo habitual de recuperación.
