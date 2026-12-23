# 02 — Prueba de iluminación y sombras 3D

## Prerequisites

Kit aprobado y Adventure cerrada. Revisar arquitectura core/renderer y presupuestos
del guion. Separar prueba local de cambios en la API pública.

## Action

Crear un prototipo R3F con dos focos hijos del coche y materiales con iluminación
real sobre suelo/fachadas/columnas. Aplicar los extras de sombra al cargar GLB.
Revisar bias, normales, pitch de focos, intensidad física y profundidad de sombras.
Demostrar paso entre columnas y giro de esquina desde cámaras lateral y aérea.
Adaptar halos/flare con oclusión de fuente. Documentar qué se reutiliza del
renderer 2.5D y qué requiere un camino 3D; no copiar sus intensidades a ciegas.

## Success Criteria

Sombras se desplazan con luz y oclusor, no atraviesan paredes y funcionan desde
las cámaras previstas. Apagar focos elimina su contribución y efectos ópticos.

## On Complete

Marcar tracking con capturas y límites, y proponer ADR antes de una API general.
