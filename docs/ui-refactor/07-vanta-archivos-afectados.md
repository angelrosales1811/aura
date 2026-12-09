# 07 — Archivos afectados por la restauración Vanta

| Archivo                                           | Acción      | Motivo                                                                                                                                          |
| ------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/styles.css`                              | Modificado  | Elevar `.dynamic-background` a `z-index: 0` y fijar dimensiones completas para que el canvas quede visible entre el fondo opaco y la aplicación |
| `src/app/App.jsx`                                 | Sin cambios | `window.VANTA.WAVES`, su `ref`, opciones y cleanup ya estaban correctos; no se necesitó reinicializar                                           |
| `index.html`                                      | Sin cambios | Los scripts Three.js r121 y Vanta Waves ya cargaban correctamente                                                                               |
| `src/components/layout/MainLayout.jsx`            | Sin cambios | El layout ya crea su propio nivel positivo sobre la capa de fondo                                                                               |
| `src/components/layout/Sidebar.jsx`               | Sin cambios | Sus capas y controles funcionan encima del canvas; no se alteraron menú ni interacción                                                          |
| `docs/ui-refactor/02-limpieza-css.md`             | Actualizado | Documentar el cambio del nivel negativo original al nivel visible                                                                               |
| `docs/ui-refactor/03-resumen-implementacion.md`   | Actualizado | Corregir la descripción de la capa Vanta y su validación                                                                                        |
| `docs/ui-refactor/05-vanta-diagnostico.md`        | Creado      | Registrar mediciones y causa raíz antes del cambio                                                                                              |
| `docs/ui-refactor/06-vanta-restauracion.md`       | Creado      | Documentar solución, capas, transparencia y validación                                                                                          |
| `docs/ui-refactor/07-vanta-archivos-afectados.md` | Creado      | Reportar los archivos de esta restauración                                                                                                      |

No se eliminó ningún archivo. No se modificaron scripts CDN, opciones Vanta ni la lógica de React.
