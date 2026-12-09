# 02 — Limpieza y consolidación CSS

## Consolidación

- `src/app/styles.css` queda como única hoja de estilos visuales de la aplicación y conserva la única importación CSS, en `src/app/main.jsx`.
- Se reemplazó el CSS previo por el Design System de referencia, adaptando sus tokens y patrones al marcado real de AIM_RBCA.
- Las clases de layouts, vistas y componentes se resuelven desde esta hoja global; no se añadieron hojas por módulo ni CSS Modules.
- El estilo inline de posicionamiento del nodo Vanta se trasladó a `.dynamic-background`. En la restauración posterior, su `z-index` pasó de `-1` a `0` y se fijaron `width`/`height` al 100% para mostrar el canvas sobre el fondo opaco del documento.

## Estilos y duplicaciones retirados o sustituidos

- Se eliminaron la paleta cian/verde y los colores locales de la estética anterior; el color de interfaz utiliza tokens de marca, texto y estado.
- Se sustituyeron el fondo y las reglas tipográficas globales anteriores por la base oscura y las familias de fuente del nuevo sistema.
- Se consolidaron el reset repetido, los estilos duplicados de `.sidebar`, `.sidebar-link`, botones, login y las reglas repetidas de breakpoints.
- Se retiraron estilos sin elemento activo correspondiente: `#particles-js`, `.crosshair` y `.sidebar-logo`. La carga de particles en `index.html` ya estaba comentada y no se cambió.
- Se reemplazaron las reglas de hover, bordes y sombras locales anteriores por superficies glass, botones, badges y estados basados en tokens.
- Se añadieron clases de presentación a Registro y al estado del callback para que utilicen las reglas compartidas, sin introducir CSS local.

## Archivos de estilos eliminados

Ningún archivo CSS fue eliminado: antes de la refactorización solo existía `src/app/styles.css`. Las reglas anteriores se retiraron o sustituyeron dentro de ese archivo; no hay imports locales obsoletos que limpiar.

## Elementos preservados

- `index.html`, los scripts Three.js/Vanta y el ciclo de vida de Vanta en `src/app/App.jsx` no se alteraron.
- El elemento que recibe Vanta conserva su capa fija y opciones; su nivel de apilamiento se elevó a `0` para evitar que quede oculto tras `html`/`body`. La inicialización y llamada a `destroy()` siguen intactas.
- Se conservan las clases y estados funcionales existentes del sidebar (expandido, colapsado, móvil, overlay, activo y logout).

## Verificación de limpieza

- Búsqueda en `src/` e `index.html`: una importación CSS; no hay SCSS/Sass/Less, CSS Modules, styled-components, bloques `<style>` ni estilos inline restantes.
- Búsqueda de colores hexadecimales: los valores cromáticos están concentrados en las variables de `src/app/styles.css`; los componentes no contienen colores ni tipografías hardcodeados.
- No se generaron archivos de estilo por vista ni se eliminaron componentes.
