# 06 — Restauración del fondo Vanta Waves

## 1. Problema encontrado

Three.js y Vanta Waves cargaban; `window.VANTA.WAVES` generaba un canvas del tamaño del viewport, pero las ondas quedaban ocultas. La capa de fondo tenía `z-index: -1` frente a los fondos opacos del documento.

## 2. Causa raíz

`html` y `body` usan `background: var(--bg-body)`. El wrapper Vanta estaba en un stacking level negativo y se pintaba detrás de esos fondos opacos. No había un error de carga de scripts, ausencia del `ref`, dimensión cero, overlay global, `opacity: 0` ni recorte por `overflow`.

Una prueba visual temporal elevando solo el fondo a `z-index: 0` mostró claramente las ondas detrás de la HomePage; el canvas se mantuvo único. Ese ajuste se aplicó después en el CSS global.

## 3. Archivos modificados y creados

- Modificado: `src/app/styles.css`.
- Actualizados: `docs/ui-refactor/02-limpieza-css.md` y `docs/ui-refactor/03-resumen-implementacion.md`, para reflejar el nivel de apilamiento corregido.
- Creados: `docs/ui-refactor/05-vanta-diagnostico.md`, este documento y `docs/ui-refactor/07-vanta-archivos-afectados.md`.
- `src/app/App.jsx` e `index.html` no requirieron cambios: inicialización, cleanup, `ref` y scripts existentes ya eran correctos.

## 4. Solución aplicada

Se mantuvo el nodo `.dynamic-background` que recibe el `ref` existente y se ajustó en `src/app/styles.css` a:

```css
position: fixed;
inset: 0;
width: 100%;
height: 100%;
z-index: 0;
```

La aplicación tiene niveles positivos (`.layout`, `.app-container`, `.page-container` en `1`; páginas de autenticación en `5`), de modo que Vanta queda delante del fondo del documento y detrás de todo el contenido. No se creó una segunda instancia, componente de efecto ni overlay.

## 5. Ajustes de z-index

- Fondo del documento: base del stacking context.
- Wrapper Vanta: `0`.
- Layout y contenedores de página: `1`.
- Vistas de autenticación: `5`.
- Elementos interiores, sidebar, overlay móvil y modal: conservan sus niveles existentes, superiores a la capa de fondo.

El canvas que genera Vanta conserva su `z-index: 0` dentro del wrapper. Como el wrapper crea su stacking context, la interfaz en el nivel superior se pinta delante del canvas.

## 6. Ajustes de transparencia

No se redujo la opacidad del tema ni se añadió un filtro global. Se mantienen los fondos `rgba()` de sidebar, cards, botones y campos; sus transparencias permiten que las ondas se perciban sin sacrificar la legibilidad. El color oscuro del body permanece como fallback.

## 7. Estrategia de capas e interactividad

- Three.js/Vanta siguen cargándose una sola vez desde `index.html`.
- El nodo Vanta permanece como hermano de `RouterProvider`, por lo que cambiar rutas no desmonta el efecto.
- Se conservan las opciones originales `mouseControls`, `touchControls`, `gyroControls`, color, brillo, altura/velocidad de onda y zoom.
- Vanta escucha mouse/touch en `window`; el contenido por encima no cancela esos eventos. No se añadió `pointer-events: none`.
- `useEffect` de `App` mantiene la inicialización de una instancia y su cleanup con `destroy()`. No se crearon canvases adicionales ni reinicios por ruta.
- No se añadió overlay oscuro de pantalla completa porque no era necesario y habría reducido la visibilidad de la animación.

## 8. Resultado y validación

- Navegador: `window.VANTA.WAVES` está disponible, se encuentra un canvas, y el wrapper cubre el viewport (`1366 × 900` en la prueba).
- El contador de animación de la instancia activa avanzó entre muestras separadas por 600 ms, confirmando movimiento continuo.
- Las ondas son visibles detrás de HomePage y LoginPage; en Login siguen apreciándose alrededor y a través de la superficie semitransparente.
- Navegar Home → Login y volver no reemplaza el nodo canvas; sigue habiendo exactamente uno.
- Se verificó la inicialización del callback sin token y navegación a NotFound en las pruebas anteriores; el contenedor global mantiene la misma capa para cualquier ruta registrada.
- `RegisterPage` comparte el layout/estilos globales. `ComingSoon` y una página Dashboard no están conectadas actualmente a rutas; no fue posible validarlas como pantallas navegables sin alterar el router.
- El cambio no altera la API, navegación, stores, autenticación, permisos, menú ni configuración funcional de Vanta.
