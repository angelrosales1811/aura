# Plan de Catalogos de Relaciones IAM

## 1. Diagnostico de arquitectura

El proyecto ya dispone de `CatalogTable`, `CatalogToolbar`, modales, Snackbar y el patron CRUD de administracion. Los cuatro catalogos de acceso se agrupan en `AccessRelationships.jsx`, reutilizando los componentes compartidos sin duplicar tablas ni clientes HTTP.

## 2. Inventario

- `src/shared/components/CatalogTable.jsx`: tabla generica reutilizable.
- `src/shared/components/CatalogToolbar.jsx`: controles genericos reutilizados por `CatalogTable`.
- `src/shared/components/StatusConfirmModal.jsx`: confirmacion de estado logico.
- `src/shared/components/Snackbar.jsx`: notificaciones.
- `src/modules/administration/services/catalogServices.js`: consultas de roles, modulos y recursos.
- `src/services/http/apiClient.js`: cliente HTTP, JWT y manejo de errores.
- `src/shared/utils/iamPermissions.js`: controles RBAC existentes.

## 3. Componentes reutilizables

Se reutilizan `CatalogTable`, `CatalogToolbar`, `StatusConfirmModal` y Snackbar.

## 4. Servicios reutilizables

Se creo `relationServices.js` con servicios especializados para los cuatro grupos:

- `rolePermissionsService`
- `roleMenusService`
- `roleModulesService`
- `moduleResourcesService`

Todos usan `apiRequest` y no crean otro cliente HTTP.

## 5. Contratos API

- Rol-permisos: GET/POST/PUT en `/roles/{id}/permissions`; PATCH en `/roles/{id}/permissions/{resourceId}/status`.
- Rol-menus: GET/POST/PUT en `/roles/{id}/menus`; PATCH en `/roles/{id}/menus/{menuId}/status`.
- Rol-modulos: GET/POST/PUT en `/roles/{id}/modules`; PATCH en `/roles/{id}/modules/{moduleId}/status`.
- Modulo-recursos: GET/POST/PUT en `/modules/{id}/resources`; PATCH en `/modules/{id}/resources/{resourceId}/status`.

## 6. DTOs

- Crear rol-permiso: `{ resourceId, permissionId, applicationId }`.
- Reemplazar rol-permisos: `{ permissions: [{ resourceId, permissionId, applicationId }] }`.
- Crear rol-menu: `{ menuId }`; reemplazar: `{ menuIds }`.
- Crear rol-modulo: `{ moduleId }`; reemplazar: `{ moduleIds }`.
- Crear modulo-recurso: `{ resourceId }`; reemplazar: `{ resourceIds }`.
- Estado: `{ active }`.

## 7. Semantica de POST

POST crea o reactiva una sola asociacion segun el contrato del backend.

## 8. Semantica de PUT

Los endpoints son reemplazos completos. Se envia el estado final completo de las asociaciones del padre. Los elementos omitidos se desactivan segun el backend.

Las tablas de Relaciones no ofrecen edición ni reemplazo general. En Rol→Recursos→Permisos, la acción «Cambiar código» está disponible para relaciones activas con permiso de actualización: consulta la matriz vigente, conserva las demás relaciones activas y envía el reemplazo completo. La API no documenta control de concurrencia, por lo que un cambio simultáneo puede sobrescribirse.

## 9. Semantica de PATCH /status

PATCH modifica exclusivamente la columna logica `active` de una relacion individual. No reemplaza ni crea conjuntos completos.

## 10. Propuesta de arquitectura

`AccessRelationships` coordina las pestañas de acceso y monta cada catalogo al seleccionarlo por primera vez. `RelationCatalog` coordina la entidad principal, carga, tabla, modales, PUT, POST y PATCH. `CatalogTable` continua representando exclusivamente registros.

## 11. Componentes nuevos

- `src/shared/components/RelationCatalog.jsx`
- `src/shared/components/RelationEditor.jsx`
- `src/modules/relations/pages/AccessRelationships.jsx`
- `src/modules/relations/services/relationServices.js`
- `src/modules/relations/config/relationSchemas.js`

## 12. Archivos modificados

`src/router/index.jsx`, `src/modules/relations/index.js` y `src/modules/relations/pages/RoleAndMenus.jsx`; las cuatro paginas agrupadas se retiraron. Se conserva `CatalogTable` para reconocer esquemas de relaciones.

## 13. Flujo de datos

1. Cargar entidades principales y opciones relacionadas.
2. Seleccionar el padre.
3. Ejecutar GET con `includeInactive=true`.
4. Mostrar el resultado en `CatalogTable`.
5. Ejecutar POST, PUT o PATCH segun la accion.
6. Volver a ejecutar GET y mostrar Snackbar.

## 14. Estrategia de PUT

El GET incluye relaciones activas e inactivas. La seleccion de edicion utiliza exclusivamente identificadores activos. PUT recibe el conjunto activo completo, evitando cambios silenciosos sobre asociaciones no visibles.

## 15. Estrategia de autorizacion

Se reutilizan los permisos RBAC existentes de roles/modulos. El backend sigue siendo la autoridad final y las respuestas 401/403 se muestran mediante el manejo global de errores.

## 16. Manejo de errores

Los errores se muestran en el modal o Snackbar. Los formularios conservan su estado al fallar y no cierran automaticamente.

## 17. Estrategia de pruebas

Validar servicios, URLs, payloads, GET, POST, PUT, PATCH, seleccion de padres, filtros, duplicados, relaciones inactivas y permisos 401/403.

## 18. Riesgos

- GET de relaciones puede variar en la forma de sus objetos anidados.
- PUT reemplaza conjuntos completos y requiere conservar el estado completo.
- Cambios simultaneos sin versionado pueden producir sobrescritura; el backend no aporta concurrencia en los contratos revisados.

## 19. Dependencias

- `apiRequest`
- `normalizeCollection`
- `CatalogTable`
- `CatalogToolbar`
- `StatusConfirmModal`
- `Snackbar`
- Servicios de catalogos
- Utilidad RBAC

## 20. Criterios de aceptacion

- Las cuatro paginas permiten seleccionar padre.
- Los registros se cargan mediante GET.
- POST crea una asociacion individual.
- PUT envia el conjunto completo segun el contrato.
- PATCH cambia solamente estado.
- CatalogTable representa los registros.
- No hay cambios CSS.

## 21. Usuarios y menus

Usuarios→Roles utiliza `GET/POST` en `/users/{id}/roles` y `PATCH` por estado desde la interfaz. El endpoint `PUT` reemplaza `{ roleIds }`, pero no se expone en la tabla de Relaciones.

Menú→Elementos utiliza `GET /navigation/menus/{id}/items`, `GET /navigation/menus/{menuId}/items/{menuItemId}`, `POST /navigation/menu-menu-items`, PATCH individual y PATCH de estado. El listado de elementos disponibles utiliza `GET /navigation/menu-items`; la asociación se crea enviando `menu_id`, `menu_item_id` y opcionalmente `display_order`.

En Menú→Elementos, «Cambiar orden» usa PATCH individual para un orden libre. Si el orden corresponde a otra relación activa, consulta la lista vigente y realiza un intercambio mediante PUT `{ items: [{ menu_item_id, display_order }] }`, conservando las demás asociaciones activas. Los intercambios que involucren relaciones inactivas se bloquean; la API no documenta una operación transaccional para ellos. Los cambios simultáneos pueden sobrescribirse durante el reemplazo.

## 23. Catalogo de relaciones de menus

`MenusRelationships.jsx` expone dos pestañas con `PageTabs`: Rol→Menús y Menú→Elementos. Reutiliza `RelationCatalog`, `CatalogTable`, `RelationEditor`, `StatusConfirmModal`, Snackbar y clases CSS existentes. La pestaña de elementos permite altas individuales, cambios de estado y cambios de orden; no ofrece edición ni reemplazo general desde la tabla.

## 22. Tabs de relaciones

`/relaciones/accesos` muestra las cuatro secciones de acceso en el orden de la interfaz y reutiliza `PageTabs`. Las secciones se montan al abrirse por primera vez y permanecen montadas al cambiar de pestaña para conservar su estado. `/relaciones/menus` redirige a la nueva ruta.
