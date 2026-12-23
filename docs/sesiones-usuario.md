# Sesiones de usuario

Las tablas de sesiones comparten los controles de búsqueda, columnas, estado,
ordenamiento y exportación de las tablas de relaciones. ID, ID USUARIO e ID
APLICACIÓN están disponibles en el selector de columnas, pero ocultos inicialmente.

La duración se calcula al recibir cada listado: desde `login_at` hasta
`logout_at`, o hasta el momento de la consulta cuando `logout_at` es `null`.
Se muestra como `DD HH:MM:SS`; una fecha inválida o un intervalo negativo se
representa con «—». Para actualizar la duración de sesiones abiertas, utiliza
el botón de actualización.

Primero se selecciona una aplicación o «TODAS». Después se selecciona un usuario
o «TODOS» y aparecen Fecha inicio y Fecha fin, vacíos inicialmente, el botón
Enviar y los accesos rápidos Hoy y 1 semana. Estos últimos actualizan las fechas
y consultan inmediatamente, usando respectivamente 1 y 7 días calendario,
incluido hoy en UTC-6. Enviar consulta las fechas seleccionadas manualmente; actualizar
reutiliza los últimos filtros consultados.
Limpiar filtros vacía la selección y las fechas y oculta los resultados
sin realizar una consulta, incluso si hay una solicitud anterior en curso.
Los filtros `application_id` y `user_id` se envían a la API cuando se selecciona
un valor concreto; «TODAS» y «TODOS» omiten el parámetro correspondiente. Las
estadísticas utilizan los mismos filtros. El catálogo de usuarios requiere permiso
de lectura de usuarios; sin él se puede seleccionar «TODOS». En Mis Sesiones
solo se ofrece el usuario autenticado o «TODOS», y el servidor mantiene el
alcance a las sesiones propias. El catálogo no está filtrado por aplicación,
porque el contrato existente no documenta ese filtro. Cada fecha
seleccionada representa un día calendario con desplazamiento fijo UTC-6.
La utilidad compartida `toUtcDayRange` envía los límites UTC como `startDate`
(inclusivo) y `endDate` (exclusivo cuando incluye hora). Por ejemplo, el 16/12/2026 comprende
desde `2026-12-16T06:00:00.000Z` hasta antes de `2026-12-17T06:00:00.000Z`.
El límite de fecha inicial utiliza también el día actual UTC-6. Al cambiar de
pestaña, los filtros se reinician.

La API también acepta fechas sin hora: `startDate` inicia el día UTC y
`endDate` incluye el día UTC completo. Los instantes deben incluir segundos,
sufijo `Z` y, opcionalmente, hasta tres decimales. La conversión de entrada usa siempre UTC-6, incluso en fechas
históricas cuando Ciudad de México observaba otro desplazamiento. Para campos
futuros de fecha y hora local sin zona, reutilizar `toUtcInstant`; no aplicar la
conversión a valores que ya incluyen zona horaria.

El cliente envía `applicationCode` en los dos flujos de autenticación. La API
resuelve el código contra aplicaciones activas y guarda su UUID como
`application_id`. El código es declarado por el cliente: no autentica por sí
solo la identidad de la aplicación ni concede permisos. Las consultas aplican
los filtros seleccionados y las revocaciones conservan su alcance anterior.

## Cierre por inactividad

La configuración del cliente está en `src/config/sessionTimeout.js`: `idleMs`
define el tiempo de inactividad (30 minutos), `warningMs` la duración de la
advertencia (30 segundos) y `activityThrottleMs` limita el registro del
movimiento del puntero. Para mostrar la advertencia durante 60 segundos, cambia
`warningMs` a `60 * 1000`. `logoutRequestTimeoutMs` limita el tiempo de espera
de la solicitud de cierre al servidor.

La actividad del teclado, puntero, desplazamiento o pantalla táctil reinicia el
conteo. Tras la inactividad se solicita confirmar «Seguir conectado»; durante
la advertencia mover el puntero o pulsar otras teclas no reemplaza esa
confirmación. El tiempo se calcula con marcas absolutas, se conserva al
recargar y se comparte entre pestañas mediante almacenamiento local. Si el
navegador limita o suspende los temporizadores, al volver se comprueba el
plazo real y la sesión puede cerrarse inmediatamente. Si todas las pestañas
están cerradas, el cliente no puede ejecutar el temporizador; la comprobación
se realiza al volver a abrir la aplicación.

Al finalizar el plazo se eliminan la sesión y el menú locales y se solicita el
cierre de la sesión actual al servidor. Si esa solicitud falla, se informa que
no se pudo confirmar la revocación en el servidor. Si el almacenamiento no está
disponible, se avisa y el control continúa únicamente en la pestaña actual.
Este control de interfaz no sustituye la expiración y validación del servidor.
