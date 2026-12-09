# 05 — Diagnóstico del fondo Vanta

## Alcance

Se revisaron `index.html`, `src/app/App.jsx`, `src/app/styles.css`, `MainLayout`, `Sidebar`, `HomePage`/`Hero`, `LoginPage` y `RegisterPage`, incluyendo el orden de scripts, stacking contexts, fondos, overflow, transparencias, `backdrop-filter` y `pointer-events`.

## Hallazgos medidos

- Los scripts de Three.js r121 y Vanta Waves están presentes en `index.html`, antes del módulo de la aplicación.
- `window.VANTA.WAVES` existe al cargar la aplicación. La instancia se crea en el `useEffect` de `App.jsx` y su cleanup llama `effect.destroy()`.
- Vanta crea exactamente un `<canvas>` dentro de `.dynamic-background`. Su posición absoluta y sus dimensiones corresponden a las dimensiones de la ventana.
- Antes del ajuste, `.dynamic-background` tenía `position: fixed`, `inset: 0` y `z-index: -1`; `html` y `body` pintaban un fondo opaco `rgb(9, 17, 31)`.
- El canvas quedaba en el stacking layer negativo, detrás del fondo opaco del documento. Por eso el motor estaba activo y el canvas presente, pero sus ondas no se veían.
- `.layout`, `.app-container`, `.page-container` y las vistas de autenticación ya usan stacking levels positivos. Sus fondos son transparentes; las tarjetas y controles glass son translúcidos y locales.
- `overflow-x: hidden` solo limita el desbordamiento horizontal del body; no recorta la capa fija. `backdrop-filter` se aplica a superficies glass puntuales, no a una capa de pantalla completa.
- La capa Vanta y el canvas no tenían `opacity` reducida ni `pointer-events: none`; el overlay de sidebar solo existe mientras el menú móvil está abierto.
- La versión Vanta Waves cargada (0.5.24) registra el movimiento de mouse/touch en `window` y lo elimina en `destroy()`, por lo que elevar el wrapper detrás de la app no impide esos controles.
- La animación se ejecuta en el animation loop de Vanta y las opciones `mouseControls`, `touchControls`, `color`, `shininess`, `waveHeight`, `waveSpeed` y `zoom` siguen como estaban.

## Causa raíz

El `z-index: -1` situaba el canvas por debajo de las superficies de fondo opacas de `html`/`body`. No era un fallo de carga de Vanta, de dimensiones del `ref`, de navegación ni de `backdrop-filter`.

Se comprobó la causa temporalmente en el navegador (sin modificar archivos): al subir solo el stacking layer del fondo a `z-index: 0`, las ondas aparecieron detrás del contenido Glass y el canvas se mantuvo único. Esta observación determinó el cambio definitivo.

## Ciclo de vida y rutas

El nodo de fondo está fuera del `RouterProvider`, por lo que permanece montado al cambiar de ruta. El efecto se inicializa desde `App` con dependencias vacías y tiene cleanup explícito. En desarrollo, React StrictMode puede ejecutar setup/cleanup/setup; el cleanup destruye la instancia anterior y no debe dejar canvas duplicados.
