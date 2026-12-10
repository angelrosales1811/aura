# Plan de refactorización de filtros en relaciones

## Inventario analizado

La aplicación comparte `CatalogTable` y `CatalogToolbar` para las tablas y su
filtro de aplicación. `RelationCatalog` administra la entidad padre, carga las
relaciones con el servicio recibido, conserva los flujos CRUD y monta
`CatalogTable`. Las páginas de relaciones cargan lookups mediante
`useRelationLookups` o `useAsyncOptions`.

| Vista | Filtro de aplicación actual | Filtro específico actual | Decisión |
| --- | --- | --- | --- |
| Rol → Módulos | Sí | Rol | Refactorizar |
| Módulos → Recursos | Sí | Módulo | Refactorizar |
| Rol → Recursos → Permisos | Sí | Rol | Refactorizar |
| Rol → Menús | Sí | Rol | Refactorizar |
| Menú → Elementos | Sí | Menú | Refactorizar |
| Usuarios → Roles | No (se oculta por diseño) | Usuario | Excluir |
| Catálogos independientes | No aplicable al objetivo de relaciones | No | Excluir |

Rutas involucradas:

- `src/shared/components/RelationCatalog.jsx`
- `src/shared/components/CatalogTable.jsx`
- `src/shared/components/CatalogToolbar.jsx`
- `src/modules/relations/pages/AccessRelationships.jsx`
- `src/modules/relations/pages/MenusRelationships.jsx`
- `src/modules/relations/services/relationServices.js`
- `src/modules/administration/services/catalogServices.js`
- `src/modules/relations/hooks/useAsyncOptions.js`
- `src/modules/relations/config/relationSchemas.js`
- `API.txt`

## Arquitectura actual

`RelationCatalog` muestra un panel independiente con el selector de rol,
módulo o menú. Al seleccionar un padre, consulta su endpoint de relación.
`CatalogTable` contiene el filtro de aplicación y oculta los demás controles y
la tabla hasta que se elige aplicación. El filtro de aplicación compara el
`applicationId` de cada relación o el alcance inferido de la entidad padre.
Los lookups de padres e hijos se cargan al montar cada vista, usualmente como
colecciones completas, y se filtran en cliente cuando se necesitan.

## Contratos y dependencias identificados

- Roles: `GET /roles` admite `applicationId`; usar este filtro server-side
  al cargar opciones de roles.
- Módulos y recursos: sus DTO contienen aplicación, pero sus listados no
  documentan `applicationId` como query. Se filtran opciones en cliente a
  partir de las colecciones completas existentes; no hay paginación documentada
  para estos listados.
- Menús: `CreateMenuDto` contiene `application_id`, pero `GET /navigation/menus`
  no documenta filtro por aplicación. El lookup debe limitar opciones por el
  `application_id` real de cada menú.
- Menu Items: su DTO contiene `applicationId` y
  `GET /navigation/menu-items` admite `applicationId`; se prioriza el filtro
  server-side para las opciones de items cuando aplica. El selector específico
  de la relación Menú → Elementos sigue siendo Menú, cuyo endpoint no documenta
  un filtro por aplicación.
- Relaciones: los servicios existentes reciben el ID del padre para consultar,
  crear, actualizar y cambiar estado. No se modificarán rutas ni contratos.
- El control de secuencia en `RelationCatalog` invalida respuestas atrasadas
  mediante un contador de solicitudes; se conservará y extenderá al cambio de
  contexto.

## Arquitectura propuesta

Mantener `CatalogTable`/`CatalogToolbar` como panel único. `RelationCatalog`
controlará la selección del padre y entregará al toolbar un control opcional de
entidad compuesto por opciones, valor, loading y callback. `CatalogTable`
seguirá siendo la única fuente de verdad de `selectedApplicationId` y avisará
a `RelationCatalog` cuando cambie la aplicación para invalidar el padre y los
registros actuales en el mismo flujo.

Los lookups se restringirán por los campos de pertenencia reales (`applicationId`,
`application_id` o la estructura documentada de la entidad). Los cambios de
aplicación limpiarán el padre y los registros inmediatamente, reiniciarán la
página y permitirán una consulta nueva solo después de seleccionar un padre
válido. Cambios del padre invalidarán solicitudes anteriores. Si no existen
entidades para una aplicación, se mostrará un estado vacío accesible.

## Alcance y exclusiones

Se refactorizan únicamente las cinco relaciones que actualmente tienen ambos
filtros. `Usuarios → Roles` queda intacta porque su filtro de aplicación está
oculto actualmente; no se agregará uno. Los catálogos de Applications, Roles,
Modules, Resources y Permissions no se alteran. No se modifican permisos,
validaciones, contratos REST, endpoints ni reglas CRUD.

## Riesgos

- Las formas de propiedad de aplicación mezclan `applicationId` y
  `application_id`; el filtrado debe aceptar únicamente alias conocidos y fallar
  cerrado cuando una opción no permite demostrar su pertenencia.
- El listado de menús no documenta filtro de aplicación. Depende de que cada
  menú retornado incluya `application_id`; si la respuesta real lo omite, no se
  podrá filtrar de forma segura sin corregir el contrato/backend.
- El lookup de Menu Items sí permite `applicationId`, pero no se debe confundir
  ese selector de opciones CRUD con el filtro específico por menú.
- Al cambiar rápidamente de aplicación o padre, respuestas de relaciones
  obsoletas no deben reemplazar el estado vigente.
- Mantener “incluir inactivos” en los lookups respeta el comportamiento actual
  de selección; el estado del registro de relación permanece administrado por
  el filtro de Estado.

## Plan de implementación

1. Añadir la interfaz opcional de filtro de entidad a los controles compartidos.
2. Elevar el selector de entidad de `RelationCatalog` al toolbar sin duplicar
   el estado de aplicación.
3. Filtrar opciones por aplicación conforme a la pertenencia real de cada
   entidad y a los parámetros documentados.
4. Invalidar padre, filas y peticiones al cambiar aplicación; conservar los
   filtros secundarios y los flujos CRUD.
5. Eliminar el panel independiente solo para las relaciones dentro del alcance.
6. Documentar la jerarquía, los servicios/contratos y las limitaciones
   verificadas.

## Plan de pruebas y criterios de aceptación

- El toolbar muestra Aplicación seguido inmediatamente por el selector
  específico solo en las cinco relaciones afectadas.
- Las opciones del selector específico pertenecen a la aplicación activa.
- Cambiar aplicación limpia la selección y filas previas; respuestas viejas no
  aparecen si las solicitudes finalizan fuera de orden.
- Sin aplicación o entidad no se muestran controles secundarios, tabla ni
  paginación; una aplicación sin entidades presenta mensaje informativo.
- Seleccionar padre carga sus relaciones; CRUD, estado, búsqueda, orden,
  paginación y exportación conservan su contexto actual.
- `Usuarios → Roles` y los catálogos independientes permanecen compatibles.
- Ejecutar pruebas enfocadas, build y `git diff --check`; anotar como pendientes
  las validaciones que requieran sesión real/API.

## Resultado de implementación

### IMPLEMENTADO

- Se declaró `applicationScoped` solo en las cinco relaciones identificadas.
- `CatalogToolbar` admite un filtro de entidad opcional y lo sitúa inmediatamente
  después del filtro de aplicación. El selector específico no aparece en
  `Usuarios → Roles`.
- `RelationCatalog` controla el filtro de aplicación de estas relaciones y
  mantiene el panel del selector específico fuera del toolbar únicamente para
  la relación excluida.
- Roles se solicitan por aplicación mediante el parámetro documentado
  `applicationId`. Módulos, recursos y menús se filtran por los campos de
  propiedad disponibles en sus colecciones completas, porque sus listados no
  documentan el mismo query.
- Al cambiar aplicación se limpian inmediatamente el padre y las filas; al
  cambiar padre se invalidan las solicitudes anteriores. Si hay una sola
  entidad se selecciona automáticamente; con varias, se requiere selección.
- Las opciones CRUD de las cinco relaciones también se restringen a la
  aplicación activa cuando tienen propiedad de aplicación explícita. No cambian
  sus servicios ni operaciones REST.
- Se agregó `filterOptionsByApplication` con pruebas para alias camelCase,
  snake_case, propiedad anidada y rechazo de opciones sin aplicación.
- El payload compartido para `GET /navigation/menus/{id}/items` usa `nombre`
  para el nombre visible. `normalizeRelationRecord` lo convierte a la clave
  canónica `external_name_item`, evitando crear el alias genérico `external_name`;
  la columna se etiqueta `Elemento Asociado`.

### VALIDADO

- Pasaron 15 pruebas unitarias enfocadas en filtrado por aplicación,
  normalización de relaciones/columnas y fechas.
- `npm run build` finaliza correctamente.
- `git diff --check` finaliza correctamente.
- El documento OpenAPI local confirma `GET /roles?applicationId=...`, los
  campos de aplicación de Roles, Módulos, Recursos y Menu Items, y que
  `GET /navigation/menus` no documenta filtro por aplicación.

### NO VALIDADO / LIMITACIONES

- `npm run lint` no pudo iniciar ESLint 9.39.5 porque el proyecto no contiene
  `eslint.config.js`; no se cambió la configuración del proyecto para ocultar
  este bloqueo.
- No se ha ejecutado validación interactiva autenticada de CRUD ni cambio
  rápido entre aplicaciones.
- No se ha comprobado el payload runtime de `GET /navigation/menus` en un
  entorno autenticado. La selección de menús falla de forma cerrada si el DTO
  no incluye `application_id`/`applicationId`; si falta ese dato, se requiere
  exponerlo en la respuesta del backend, no se puede inferir de manera segura.
- La validación IAM/RBAC y los estados de error reales dependen de sesión y API
  disponibles; el filtro frontend no sustituye la autorización del backend.

La build advierte que Node.js 20.18.1 está por debajo de la versión mínima
recomendada por Vite (20.19+) y que el bundle principal supera 500 kB.
