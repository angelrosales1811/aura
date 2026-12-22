# Plan del Simulador y Comparador de Navegación IAM

La vista previa representa un menú con un solo elemento como una entrada directa,
sin desplegar el elemento en la lista lateral. La ruta y los datos del elemento
siguen disponibles para inspección y comparación; la simulación no navega ni
modifica la sesión. Los árboles y las exportaciones conservan la estructura real.

## 1. Diagnóstico

- `src/modules/navigation/pages/NavigationSimulator.jsx` existe, pero solo renderiza el título dentro de `PageContainer`.
- La ruta `/navegacion/simulador_navegacion` ya está registrada en `src/router/index.jsx` y exportada desde `src/modules/navigation/index.js`.
- `src/components/layout/Sidebar.jsx` representa la navegación autenticada con `useMenuStore`, `NavLink` y `IconRenderer`. El servicio `src/services/menu/menuService.js` consume `/navigation/my-menu` de forma separada.
- La selección y expansión del sidebar real están ligadas a la ruta y a la sesión. No es seguro reutilizarlo para simulación administrativa porque selecciona rutas reales y toma sus menús del estado global.
- `AccessTree.jsx` y `NavigationTree.jsx` ya son módulos funcionales independientes. La tarea explícitamente los protege; no se modificarán ni se acoplarán al simulador.
- `apiRequest` agrega JWT, refresca sesión, informa errores HTTP y registra solicitudes. Es el cliente adecuado para ambos endpoints administrativos.
- `usersService`, `applicationsService`, `rolesService` y `getRolesForApplication` existen en `catalogServices.js`. `filterOptionsByApplication` valida el alcance de roles por aplicación.
- `IconRenderer` resuelve nombres de Lucide con fallback `Folder`; `downloadFile` y `sanitizeFilename` ya son reutilizables.
- Snackbar está disponible globalmente. Las pruebas existentes usan `node:test`, Vite SSR y `renderToStaticMarkup`; no se requiere una dependencia nueva.

## 2. Contratos y límites de API

Los endpoints a integrar son:

- `GET /api/v1/navigation/user/{userId}/menu`
- `GET /api/v1/navigation/role/{roleId}/menu`

El cliente central recibe rutas relativas al prefijo de API, por lo que las rutas de servicio serán `/navigation/user/{id}/menu` y `/navigation/role/{id}/menu`; los identificadores se codifican con `encodeURIComponent`.

La respuesta indicada en las instrucciones es un arreglo de menús, cada uno con `id`, `applicationId`, `name`, `icon` e `items`; cada elemento contiene `id`, `name`, `route` e `icon`. La documentación OpenAPI enumera ambas rutas, pero no especifica el schema de sus respuestas. No se usará la respuesta distinta de `/my-menu`, no se inferirán datos de usuario/rol desde esos endpoints y no se modificarán backend ni base de datos.

Los nombres descriptivos se resuelven desde catálogos confiables. Si una aplicación no está en el catálogo, se presenta su `applicationId`. Los roles se solicitan por aplicación mediante `getRolesForApplication` y además se validan con `filterOptionsByApplication`.

## 3. Arquitectura propuesta

`NavigationSimulator.jsx` mantiene las dos secciones montadas y alterna cuál se muestra para conservar estados y evitar solicitudes al cambiar de vista:

1. **Simulación visual**: selección de usuario/rol, aplicación, resultado individual, métricas, búsqueda, lista lateral simulada, elementos y detalles.
2. **Comparador**: dos paneles de consulta independientes, intercambio y limpieza de lados, filtros por categoría/estado/búsqueda, detalle de diferencias y resaltado de la entidad seleccionada.

El simulador será estrictamente de solo lectura. La vista previa tendrá controles propios de expandir/contraer y seleccionar, pero no utilizará `NavLink`, `useNavigate`, `useMenuStore`, `/my-menu`, ni alterará token, usuario, menú real o permisos.

## 4. Modelo de datos y comparación

La normalización común acepta únicamente el arreglo descrito por el contrato, conserva `raw` sin mutar y deriva `subjectType`, `subjectId`, aplicaciones agrupadas por `applicationId`, menús, elementos, métricas y diagnósticos de integridad. UUID faltantes se reportan y reciben una clave contextual determinista; nunca se usa el índice como identidad. El orden original se conserva en las vistas, pero no se considera diferencia funcional.

El comparador identifica entidades por UUID y relaciones por contexto:

- Aplicación: `applicationId`.
- Menú: UUID de menú; su asociación se identifica por `applicationId + menuId`.
- Elemento: UUID de elemento; su asociación se identifica por `applicationId + menuId + itemId`.
- Campos comparados: nombre e icono para menú; nombre, ruta e icono para elemento.
- Cambios de asociación se informan aparte de cambios de la entidad para no convertir una reubicación en eliminación/creación.
- Las rutas se comparan como cadenas exactas. No se infieren permisos desde una ruta y los valores de icono recibidos se comparan sin resolverlos a componentes.
- Salida categorizada en coincidencias, exclusivos A/B, modificaciones, asociaciones exclusivas y datos inconsistentes. El orden no se reporta como cambio funcional.

## 5. Servicios, estado y errores

- Un servicio nuevo de módulo usa `apiRequest` para ambos endpoints y deduplica solicitudes en curso para la misma combinación de tipo e ID.
- Cada resultado mantiene estado independiente (tipo, identificador, resultado, aplicación, loading y error). Los efectos invalidan respuestas obsoletas al cambiar de entidad o desmontar.
- Cambiar entre simulador y comparador no monta/desmonta las secciones ni vuelve a consultar.
- Usuarios y aplicaciones se cargan mediante catálogos existentes. Roles solo se consultan con una aplicación seleccionada.
- Se distinguen resultado vacío y error, incluyendo 401, 403, 404, 500, red y contrato incompatible. A y B reportan errores de manera independiente.
- No se modifican interceptores, estado de autenticación ni políticas de autorización.

## 6. Archivos previstos

### Crear

- `src/modules/navigation/services/navigationSimulatorService.js`: adaptador HTTP para usuario/rol y deduplicación de solicitudes concurrentes.
- `src/modules/navigation/utils/navigationSimulationModel.js`: validación, normalización, filtros, métricas y proyección segura para exportación.
- `src/modules/navigation/utils/navigationComparisonModel.js`: comparación pura de entidades, asociaciones y campos.
- `src/modules/navigation/hooks/useNavigationSimulation.js` y `useNavigationSimulationSlot.js`: estados independientes, invalidación de respuestas obsoletas, roles por aplicación e intercambio A/B.
- `src/modules/navigation/components/NavigationSubjectControls.jsx`: selección de usuario/rol, alcance de aplicación y filtro de resultados.
- `src/modules/navigation/components/NavigationSimulationPane.jsx`: controles y resultado visual de una consulta.
- `src/modules/navigation/components/NavigationComparisonWorkspace.jsx`: paneles A/B, filtros, acciones y diferencias.
- `src/modules/navigation/components/NavigationSidebarPreview.jsx`: previsualización aislada, con el patrón visual del menú real y sin navegación.
- `src/modules/navigation/pages/NavigationSimulator.css`: estilos aislados y responsive del módulo.
- Pruebas `node:test` para modelo, comparación y servicio dentro de `src/modules/navigation`.

### Modificar

- `src/modules/navigation/pages/NavigationSimulator.jsx`: coordinar vistas y catálogos en la página placeholder.
- `docs/PLAN_SIMULADOR_NAVEGACION_IAM.md`: registrar verificación y limitaciones.

No se prevén modificaciones a `Sidebar.jsx`, `menuService.js`, `menuStore.js`, `router/index.jsx`, `AccessTree.jsx`, `NavigationTree.jsx`, otros módulos, dependencias, backend ni base de datos.

## 7. Exportación y diseño

Se reutilizan `downloadFile` y `sanitizeFilename`. TXT y JSON exportan proyecciones explícitas de menús, elementos, rutas, métricas y diferencias; se excluyen tokens, headers y campos fuera del contrato.

La UI usa variables CSS del tema existente, `IconRenderer`, etiquetas textuales además del color, focus visible, controles etiquetados y diseño responsive. No se introduce una segunda navegación funcional ni una nueva biblioteca de diagramas.

## 8. Estrategia de pruebas y aceptación

- Normalización: arreglos vacíos, varias aplicaciones, menú sin elementos, ruta vacía, icono desconocido, UUID ausente/repetido, orden y no mutación.
- Comparación: resultados equivalentes, exclusivos por lado, campos modificados, asociación de menú/elemento, rutas compartidas y nombres repetidos.
- Servicio: rutas codificadas correctas, validación de IDs y deduplicación concurrente.
- Exportación: campos permitidos, ambos lados y diferencias; sin datos sensibles.
- Regresión: ejecutar pruebas de navegación existentes, pruebas nuevas, `git diff --check`, formato y build.
- Aceptación: usuario-rol, rol-rol y usuario-usuario se comparan independientemente; los controles de aplicación filtran correctamente; seleccionar una opción nunca navega ni altera sesión/RBAC; AccessTree y Árbol de Navegación permanecen intactos.

## 9. Riesgos y limitaciones conocidas

- El OpenAPI no describe el schema de respuestas para las rutas de simulación. La normalización seguirá el contrato proporcionado en las instrucciones y presentará errores de contrato si el backend se aparta de él.
- No se conoce en frontend una garantía de unicidad para IDs faltantes o duplicados. Se conservan como inconsistencias y no se infieren entidades ni relaciones.
- La consulta real requiere sesión y autorización administrativas existentes; la UI no agrega un bypass ni promete acceso a usuarios/roles no autorizados.

## 10. Implementación y verificación

- Implementados el adaptador para ambos endpoints, deduplicación de solicitudes en curso, filtro de roles por aplicación, normalización y métricas, comparación de entidades/asociaciones, exportación TXT/JSON y vistas de solo lectura.
- Las vistas del simulador y del comparador permanecen montadas al alternar; cada panel de comparación mantiene solicitud, selección y filtro independientes.
- La vista previa expone rutas como texto y controles de selección/expansión propios; no usa `NavLink`, `useNavigate`, `useMenuStore` ni `/my-menu`.
- Estilos namespaced en `NavigationSimulator.css`; no se añaden reglas al sidebar real.
- Se añadieron pruebas focalizadas para contrato, métricas, filtros, exportación, equivalencia, modificaciones, reubicaciones, inconsistencias, endpoint y deduplicación.
- Verificación final: 26 pruebas focalizadas (incluidas las regresiones de navegación) aprobadas; `npm run build`, Prettier y `git diff --check` aprobados.
- El build terminó con advertencias de entorno: Node.js 20.18.1 está por debajo del mínimo indicado por Vite (20.19) y el bundle principal supera 500 kB. No impidieron completar el build.
- La vista se renderizó en prueba SSR para comprobar que la identidad y las rutas aparecen como texto y no como enlaces. La validación interactiva en navegador requeriría iniciar sesión en la aplicación.
