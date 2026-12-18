# Endpoints relacionados con `user_sessions`

La aplicación cliente envía `applicationCode` obligatorio en autenticación.
La API comprueba que exista y esté activa, y almacena su UUID en
`application_id`. Un código enviado por el cliente no acredita su identidad ni
autoriza el acceso. Los clientes existentes deben actualizarse antes de usar
los endpoints de creación de sesiones.

## Contratos modificados

1. `POST /api/v1/auth/login`: requiere `applicationCode`; crea una sesión.
2. `POST /api/v1/auth/google/callback`: requiere `applicationCode`; crea una sesión.
3. `GET /api/v1/sessions`: cada sesión incluye `application_id`; acepta límites UTC exactos.
4. `GET /api/v1/sessions/active`: cada sesión incluye `application_id`; acepta límites UTC exactos.
5. `GET /api/v1/sessions/me`: cada sesión incluye `application_id`; acepta límites UTC exactos.
6. `GET /api/v1/sessions/{id}`: incluye `application_id`.
7. `GET /api/v1/users/{id}/sessions`: cada sesión incluye `application_id`.

## Dependencias revisadas sin cambio de contrato

8. `GET /api/v1/sessions/stats`: agrega las sesiones sin filtrar por aplicación; acepta límites UTC exactos.
9. `PATCH /api/v1/sessions/{id}/revoke`: revoca una sesión y sus tokens.
10. `POST /api/v1/auth/refresh`: consulta o cierra la sesión durante la renovación.
11. `POST /api/v1/auth/token/introspect`: comprueba que la sesión esté activa.
12. `POST /api/v1/auth/logout`: cierra la sesión actual.
13. `POST /api/v1/auth/logout-all`: cierra todas las sesiones del usuario.
14. `PATCH /api/v1/users/{id}/revoke-all-sessions`: cierra todas las sesiones del usuario.
15. `GET /api/v1/monitoring/dashboard`: incluye el total de sesiones activas.
16. `GET /api/v1/monitoring/users/active`: considera actividad de sesiones.
17. `GET /api/v1/monitoring/users/top`: considera actividad de sesiones.
18. `GET /api/v1/monitoring/users/inactive`: considera actividad de sesiones.
19. `GET /api/v1/auth/me`: usa la validación compartida de la sesión JWT.

Todos los demás endpoints protegidos por `JwtAuthGuard` también validan la
sesión mediante esa misma estrategia, sin cambios en su contrato. No se crearon
endpoints nuevos de edición o eliminación física de sesiones, ni filtros por
aplicación. El login con contraseña conserva el cierre previo de las sesiones
del usuario en todas las aplicaciones.

## Filtros de fecha con hora UTC

Los siguientes endpoints aceptan `startDate` inclusivo y `endDate` exclusivo
con hora UTC, por ejemplo `2026-12-01T06:00:00.000Z`. El formato exige
segundos y `Z`, con hasta tres decimales opcionales. Una fecha sin hora
`YYYY-MM-DD` conserva su comportamiento anterior: inicio del día UTC para
`startDate` y día UTC completo para `endDate`. Los límites pueden combinar
ambos formatos. Auditoría sigue rechazando combinaciones con sus filtros
heredados de fecha.

1. `GET /api/v1/sessions`
2. `GET /api/v1/sessions/active`
3. `GET /api/v1/sessions/stats`
4. `GET /api/v1/sessions/me`
5. `GET /api/v1/navigation/history`
6. `GET /api/v1/audit/history`
7. `GET /api/v1/audit/access-history`
8. `GET /api/v1/audit/rbac`
9. `GET /api/v1/audit/rbac/entity/{entity}`
10. `GET /api/v1/audit/rbac/entity/{entity}/{id}`
11. `GET /api/v1/monitoring/users/active`
12. `GET /api/v1/monitoring/users/top`
13. `GET /api/v1/monitoring/users/inactive`
14. `GET /api/v1/monitoring/catalogs/top-used`
15. `GET /api/v1/monitoring/applications/top-used`
16. `GET /api/v1/monitoring/catalogs/recent`

Los clientes que hayan adoptado `startAt` o `endBefore` deben cambiar a
`startDate` y `endDate` junto con el despliegue de esta versión de la API.
