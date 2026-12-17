# Plan técnico: Árbol de Navegación

## Diagnóstico actual

- La ruta `/usuarios/arbol_navegacion` ya está registrada en `src/router/index.jsx` y exportada desde `src/modules/users/index.js`.
- `src/modules/users/pages/NavigationTree.jsx` es actualmente un placeholder.
- `AccessTree.jsx` tiene carga de usuarios, selector, filtros, métricas, exportación y consumo de `/users/{id}/access-tree`.
- `AccessTreeViews.jsx` contiene componentes reutilizables de jerarquía, mapa y panel de detalles; el modelo IAM está separado en `accessTreeModel.js`.
- `usersService` y `applicationsService` están disponibles mediante `catalogServices`; `apiRequest` aplica autenticación central y maneja errores HTTP.
- `IconRenderer` resuelve nombres de Lucide y usa un fallback `Folder` para iconos desconocidos.
- El proyecto no tiene `@xyflow/react` ni ELK; la vista existente usa SVG/HTML nativo. No es necesaria otra dependencia.
- `API.txt` documenta `GET /api/v1/users/{id}/menu-tree` con JWT, pero no especifica el schema. La forma de respuesta detallada proviene de las instrucciones del usuario.

## Contrato y modelo

La respuesta contiene `user` y `menus`; cada menú contiene `id`, `icon`, `name`, `applicationId` e `items`, y cada elemento contiene `id`, `icon`, `name` y `route`.

El modelo normalizado presenta Usuario → Aplicación (agrupada por `applicationId`) → Menú → Elemento. La ruta permanece como atributo del elemento, no como una entidad ni relación de autorización. Los nombres de aplicación solo se muestran si se resuelven desde `applicationsService`; de otro modo se presenta el ID recibido.

## Estrategia

- Compartir la carga/selección de usuarios y el selector entre páginas.
- Generalizar las vistas actuales mediante props opcionales, manteniendo exactamente los defaults usados por Árbol de Acceso.
- Reutilizar panel de detalles, icon resolver, cliente HTTP y descarga de archivos.
- Normalizar el endpoint sin mutar el JSON; diferenciar IDs de entidad e IDs contextuales para instancias visuales repetidas.
- Mantener selección de aplicación, menú, consulta y filtro de rutas como estado único compartido entre vista árbol y mapa.
- Mostrar relaciones solo de usuario, agrupación por aplicación, menú y elemento.

## Archivos previstos

### Modificar

- `src/modules/users/pages/AccessTree.jsx`: consumir el hook y componentes compartidos con comportamiento equivalente.
- `src/modules/users/components/AccessTreeViews.jsx`: admitir iconos, filtros, etiquetas y leyenda configurables; extraer el panel visual común.
- `src/modules/users/utils/accessTreeModel.js`: permitir búsqueda y predicado de filtro adicionales sin cambiar los valores predeterminados.
- `src/modules/users/pages/NavigationTree.jsx`: implementar la página, selector, métricas, errores y coordinación.
- `src/app/styles.css`: estilos namespaced para el árbol/mapa de navegación que reutilizan el diseño existente.

### Crear

- `src/modules/users/hooks/useUserSelection.js`: listado y selección compartida de usuarios.
- `src/modules/users/components/UserSelector.jsx`: selector visual reutilizable.
- `src/modules/users/services/navigationTreeServices.js`: adaptador del endpoint con `apiRequest`.
- `src/modules/users/utils/navigationTreeModel.js`: validación, normalización, filtros, métricas y exportaciones específicas de navegación.
- `src/modules/users/utils/navigationTreeModel.test.js`: pruebas del contrato y modelo.
- `src/shared/utils/downloadFile.js`: descarga y sanitización reutilizadas por ambos árboles.
- `docs/plan-arbol-navegacion.md`: diagnóstico, arquitectura y reporte de entrega.

## Riesgos y aceptación

- El OpenAPI no define el schema detallado ni un permiso RBAC específico para este endpoint; el backend conserva la autorización y la interfaz debe presentar 401/403 claramente.
- El catálogo de aplicaciones puede no estar autorizado o no incluir una aplicación recibida. En ese caso se usa el `applicationId`, nunca un nombre estático.
- Las regresiones se reducen manteniendo props predeterminadas en las vistas de acceso y ejecutando sus pruebas de modelo/servicio además de las pruebas nuevas.
- Aceptación: endpoint real, ambas vistas desde una respuesta, métricas de apariciones/únicos/rutas, filtro por aplicación/menú/ruta, detalles con copiar ID/ruta, TXT/JSON sanitizado, estados vacíos/errores y compilación correcta.

## Implementación y verificación

- Implementados el servicio `GET /users/{id}/menu-tree`, el modelo de navegación y la página con selector compartido, árbol/mapa, iconos Lucide, filtros comunes, panel de detalles, copiar ID/ruta y exportación TXT/JSON.
- El catálogo de aplicaciones solo aporta nombres verificados. Si no está disponible, se informa el error y se conservan los ID recibidos como etiquetas.
- Compartidos entre Acceso y Navegación: hook/selector de usuario, vistas de árbol/mapa, panel de detalles y utilidades de descarga. Los valores predeterminados y ramas RBAC de Acceso se conservan.
- `node --test` sobre las pruebas de Acceso, navegación y nombres de archivo: 15 pruebas aprobadas.
- `npm run build`: correcto. Vite advirtió que Node 20.18.1 es inferior a su mínimo recomendado (20.19) y sobre el tamaño del bundle.
- `npm run lint`: no ejecutable porque el repositorio no tiene `eslint.config.js`, requerido por ESLint 9.
- La página se abrió en el navegador; los servicios de usuarios y aplicaciones respondieron 401 por falta de una sesión autenticada. Por eso se verificó la presentación del error, pero no se pudo comprobar el flujo con datos reales del backend.
