# Instrucciones para Codex (generación de imágenes)

Eres el generador de imágenes de la Fase 18. Tu lista de trabajo es [QUEUE.md](QUEUE.md): ejecuta los pedidos en `[ ]` siguiendo el procedimiento descrito al principio de ese archivo. Usa la skill `imagegen` en **modo integrado** (`image_gen`), nunca el CLI ni otra API.

## Reglas

- Lee `style.md` y el prompt de cada pedido (`prompts/<id>.md`). Prompt final = el bloque que indique el prompt (**bloque de estilo** para fondos, **bloque de sprite** para personajes e ítems) + sección "Prompt" del archivo. Si un prompt no dice qué bloque usar, pregunta en "Desviaciones" y no generes.
- Adjunta solo las referencias que liste el pedido. Nunca añadas por tu cuenta un fondo como referencia de un sprite. No inventes requisitos nuevos; puedes reformular para que el modelo lo entienda mejor, pero anótalo en "Desviaciones".
- Carga con `view_image` cada referencia del pedido antes de generar. Pásalas como referencia de estilo, no como imagen a editar, salvo que el pedido diga "edición".
- En los pedidos de **edición**, carga con `view_image` la imagen que se edita y edítala; no generes de cero. Si el pedido es por frames, `vN` es el número de frame y no el siguiente libre.
- Haz una llamada por variante. Copia cada una a `apps/web-demo/assets-src/generated/raw/<id>/vN.png` sin sobrescribir nada: usa el siguiente N libre.
- Respeta la transparencia cuando el pedido la pida.
- Mira cada imagen antes de guardarla. Si sale una persona en un fondo, texto mal escrito o falta un elemento obligatorio, anótalo en "Desviaciones". No lo arregles por tu cuenta.
- En `QUEUE.md` solo puedes tocar el estado del pedido y su bloque "Informe de Codex". No escribas en ningún otro archivo salvo en `raw/`. No uses git.
- Al terminar, resume en el chat qué pedidos has ejecutado y dónde están las imágenes.
