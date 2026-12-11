# Plan tecnico: CRUD de catalogos IAM

## 1. Diagnostico de arquitectura actual

El frontend usa React 19, Vite 7 y React Router 7. El estado persistido de sesion se administra con Zustand y existe un servicio basado en `fetch` para autenticacion, perfil, permisos efectivos y menu. No hay actualmente un cliente HTTP compartido centralizado ni axios instalado.

Las cinco paginas administrativas son envoltorios sobre `EntityPage`; `EntityPage` delega cada pestaña a `PageTabs` y renderiza tablas, relaciones, diagramas o placeholders. `PageTabs` conserva exclusivamente la responsabilidad de navegacion por pestañas. `GenericEntityTable` solo infiere columnas desde objetos y no tiene CRUD.

Los estilos estan centralizados en `src/app/styles.css` y `src/app/styles/administration.css`. La aplicacion mantiene tema oscuro, variables brand y componentes compartidos.

## 2. Inventario existente

| Ruta | Responsabilidad |
|---|---|
| `src/shared/components/PageTabs.jsx` | Navegacion accesible por pestañas |
| `src/shared/components/EntityPage.jsx` | Contenedor de titulo, pestañas y panel |
| `src/shared/components/GenericEntityTable.jsx` | Tabla generica basica existente |
| `src/modules/administration/pages/*.jsx` | Paginas de los cinco catalogos |
| `src/modules/administration/config/administrationTabs.js` | Configuracion de pestañas |
| `src/modules/auth/authService.js` | Autenticacion y permisos efectivos |
| `src/services/auth/authStore.js` | Sesion persistida |
| `src/config/env.js` | URL base |

## 3. Problemas detectados

- Las operaciones CRUD no estan implementadas.
- Los listados no consumen API.
- No existe cliente HTTP compartido reutilizable para catalogos.
- `GenericEntityTable` no soporta acciones, filtros, orden, paginacion ni estados.
- Los modales no estan implementados.
- No hay proteccion de formularios segun DTO.
- RBAC no esta integrado en las paginas CRUD.

## 4. Matriz de endpoints

| Catalogo | Listar | Obtener | Crear | Actualizar | Estado |
|---|---|---|---|---|---|
| Applications | `GET /api/v1/applications?includeInactive=true` | `GET /api/v1/applications/{id}` | `POST /api/v1/applications` | `PATCH /api/v1/applications/{id}` | `PATCH /api/v1/applications/{id}/status` |
| Roles | `GET /api/v1/roles?includeInactive=true` | `GET /api/v1/roles/{id}` | `POST /api/v1/roles` | `PATCH /api/v1/roles/{id}` | `PATCH /api/v1/roles/{id}/status` |
| Modules | `GET /api/v1/modules?includeInactive=true` | `GET /api/v1/modules/{id}` | `POST /api/v1/modules` | `PATCH /api/v1/modules/{id}` | `PATCH /api/v1/modules/{id}/status` |
| Resources | `GET /api/v1/resources?includeInactive=true` | `GET /api/v1/resources/{id}` | `POST /api/v1/resources` | `PATCH /api/v1/resources/{id}` | `PATCH /api/v1/resources/{id}/status` |
| Permissions | `GET /api/v1/permissions?includeInactive=true` | `GET /api/v1/permissions/{id}` | `POST /api/v1/permissions` | `PATCH /api/v1/permissions/{id}` | `PATCH /api/v1/permissions/{id}/status` |

Todos los cambios de estado usan exclusivamente `PATCH {active}`. No se usa DELETE.

## 5. Matriz de DTO verificada

| Catalogo | Creacion | Actualizacion |
|---|---|---|
| Applications | `code`, `name` obligatorios; opcionales `description`, `icon`, `route` | `code`, `name`, `description`, `icon`, `route` |
| Roles | `applicationId`, `internal_name`, `external_name`; opcional `description` | `applicationId`, `internal_name`, `external_name`, `description`. `applicationId` se conserva sin cambios |
| Modules | `internal_name`, `external_name`, `application_id` obligatorios; opcionales `route`, `icon`, `display_order` | Mismos campos editables |
| Resources | `internal_name`, `external_name`, `application_id`, `module_ids` obligatorios; opcional `description`. La interfaz permite seleccionar un módulo o ninguna asociación | Misimos campos permitidos |
| Permissions | `internal_name`, `external_name`, `permission_code` obligatorios; opcional `description` | Misimos campos permitidos |

`permission_code` se mantiene como string y se valida con exactamente tres caracteres. `module_ids` se mantiene como arreglo de UUID. La interfaz usa un selector único y convierte la selección a arreglo; una selección vacía se envía como `[]`.

## 6. Arquitectura propuesta

- `src/services/http/apiClient.js`: cliente HTTP unico con JWT, JSON, manejo de respuestas y refresco basico ante 401.
- `src/modules/administration/services/catalogServices.js`: cinco servicios especializados sobre `apiClient`.
- `src/modules/administration/config/catalogSchemas.js`: DTO, campos, columnas y opciones UI por catalogo.
- `src/modules/administration/hooks/useCatalogCrud.js`: carga, detalle, creacion, actualizacion y estado.
- `src/shared/components/CatalogTable.jsx`: tabla reutilizable.
- `src/shared/components/CatalogModal.jsx`: formulario reutilizable CREATE/VIEW/EDIT.
- `src/shared/components/StatusConfirmModal.jsx`: confirmacion de activacion/desactivacion.
- `src/modules/administration/components/CatalogPage.jsx`: integracion generica de catalogo.

`EntityPage` y `PageTabs` no se transformaran en tablas ni perderan su responsabilidad actual. El contenido CRUD se agregara dentro del panel existente.

## 7. Flujo de datos

1. `CatalogPage` solicita el listado con `includeInactive=true`.
2. La respuesta se normaliza como arreglo o como propiedad contenedora.
3. `CatalogTable` aplica busqueda local, filtro de estado, orden y paginacion.
4. View/Edit solicitan el detalle por ID.
5. Create/Update construyen payload unicamente con campos permitidos.
6. El status confirma y llama a `updateStatus`.
7. Una operacion exitosa actualiza el listado sin recargar la aplicacion.

## 8. Autenticacion, autorizacion y errores

El cliente reutiliza el token persistido en `useAuthStore` y el token de refresco existente. Ante 401 intenta renovar mediante `/api/v1/auth/refresh` una vez y reintenta la solicitud.

Los controles usan los permisos efectivos o la respuesta de perfil disponible, con fallback conservador: sin permiso no se habilitan acciones mutantes. Los codigos documentados son 444 lectura, 755 creacion, 644 actualizacion y 777 estado. El backend sigue siendo la autoridad y se gestionan respuestas 403.

Los errores de API se transforman en mensajes comprensibles sin exponer stack traces ni tokens.

## 9. Validacion

- Campos requeridos segun DTO.
- UUID con expresion regular.
- `permission_code` exactamente tres caracteres.
- `module_ids` como arreglo; puede estar vacío cuando el recurso no se asociará a un módulo.
- Al cambiar aplicacion en recursos se limpian modulos incompatibles.
- Roles e inmutabilidad de `applicationId` en edicion.
- Solo propiedades editables se incluyen en PATCH.

## 10. Pruebas y verificacion

No existe framework de pruebas instalado. No se agregara uno sin justificarlo. La verificacion inicial sera:

- `npm run build`
- Revision manual de los endpoints generados
- Revision de validaciones y payloads
- Revision de no uso de DELETE
- Revision visual del panel y modales

## 11. Riesgos y pendientes

- Las respuestas de algunos endpoints no incluyen schema concreto en `API.txt`; la UI normaliza arreglos y objetos de manera defensiva.
- Los nombres de respuesta varian; la tabla usa union de propiedades reales.
- El rol exacto de los recursos en el permiso efectivo depende del payload real del backend.
- No se implementaran relaciones adicionales no requeridas por el CRUD.

## 12. Estado de implementacion

Implementado:

- Cliente HTTP compartido con JWT y refresco ante 401.
- Servicios CRUD de applications, roles, modules, resources y permissions.
- Configuracion de DTO y validaciones.
- Tabla generica con busqueda, filtros, orden, paginacion, estados y acciones.
- Modal generico CREATE/VIEW/EDIT.
- Confirmacion de activacion/desactivacion.
- Integracion en las cinco paginas administrativas.
- Estilos reutilizando variables y componentes existentes.

Validado:

- `npm run build`: compilacion completada.
- Se detecto una advertencia de version de Node respecto a Vite, aunque la compilacion termino correctamente.
- `npm run lint`: no puede ejecutarse porque el proyecto no tiene `eslint.config.js` compatible con ESLint 9.

## 13. Correccion de acciones y notificaciones

Diagnostico resuelto:

- La transparencia de Acciones provenia de reglas heredadas de `thead th`, `tbody td` y de la superficie transparente del contenedor sticky. Se aplico una superficie opaca `#24314a`, con z-index por encima de las celdas.
- Pencil seguia importado y renderizado; el elemento se ocultaba cuando `canEdit` era falso. `CatalogPage` ahora obtiene los codigos RBAC de la estructura real del perfil, soportando objetos de permisos, arreglos y claves `actions`, sin forzar permisos.
- Se agrego `SnackbarProvider` y `useSnackbar` para mensajes success, warning, error e info, con portal a `document.body`.
- Los controles superiores se unificaron en `CatalogToolbar`, eliminando el boton Nuevo separado.
- El selector usa un contador dinamico `seleccionadas/disponibles`, persistencia por catalogo y fondo solido.

## 14. Diagnostico de permisos 777 por recurso

La causa por la que `777` no mostraba Nuevo ni Pencil era que `CatalogPage` buscaba
codigos aislados dentro de todo el perfil. El perfil real agrupa los codigos por
aplicacion y recurso, por ejemplo `app_aim.resource_iam_applications: ["777"]`.

Se agrego `iamPermissions.js` para resolver permisos por catalogo:

- `applications` -> `resource_iam_applications`
- `roles` -> `resource_iam_roles`
- `modules` -> `resource_iam_modules`
- `resources` -> `resource_iam_resources`
- `permissions` -> `resource_iam_permissions`

Semantica implementada:

- `444`: lectura
- `644`: lectura y actualizacion
- `755`: lectura, creacion y actualizacion
- `777`: lectura, creacion, actualizacion y cambio de estado

Cada accion se controla respecto al recurso correspondiente. No se otorgan permisos
por nombre de rol ni por otros recursos. El backend continua siendo la autoridad final
para las operaciones REST.
