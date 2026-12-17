# Plan técnico: historial de navegación

## Diagnóstico y contrato

- `NavigationHistory.jsx` integra la consulta de auditoría con una ruta ya registrada.
- `API.txt`, operación `NavigationController_getNavigationHistory`, documenta `GET /api/v1/navigation/history` y únicamente los parámetros opcionales `page`, `limit` y `action`. La respuesta paginada indicada contiene `page`, `limit`, `total` e `items`. No se enviarán otros filtros al servidor.
- `apiRequest` integra JWT, refresco, seguimiento y errores; no se modificará. La autorización del endpoint corresponde al backend: el contrato consultado no especifica un permiso concreto.
- `PageContainer`, `PageTabs`, `Snackbar`, `formatDateTime` y `downloadFile` son reutilizables. `CatalogTable` pagina localmente y está acoplada a CRUD; no representa la paginación del servidor. No existe un comparador JSON ni un visor de auditoría equivalente.
- Las páginas de simulación, árboles, sidebar, autenticación, permisos y `/my-menu` permanecen intactos.

## Diseño

- Un servicio de lectura usa `apiRequest` con `page`, `limit` y `action` documentados; el hook descarta respuestas obsoletas, cancela solicitudes al cambiar y permite reintento.
- Un modelo genérico normaliza eventos sin alterar valores originales, valida la paginación y calcula métricas de los registros cargados. El adaptador de navegación clasifica acciones conocidas y distingue actor de sujeto simulado.
- Una utilidad genérica compara recursivamente objetos y valores, distingue ausencias de null y usa identidad configurable para arrays. Las claves ausentes o duplicadas se reportan y no se emparejan por posición. El adaptador de `menu_menu_item` usa `menuItemId`; metadatos se clasifican por campos configurables.
- La página muestra primero el selector de aplicación. Una vez seleccionada, descarga las páginas del historial, filtra por aplicación y construye el catálogo de acciones con esos registros. El panel compartido permite buscar, filtrar por acción y resultado, elegir columnas y ajustar caracteres. Por defecto se ocultan Registro, Usuario ejecutor y Aplicación. La tabla permite ordenar por varias columnas antes de paginar; Excel exporta los registros filtrados en ese orden y las columnas seleccionadas.
- La tabla de historial reutiliza las celdas, el modal de valor completo y los estilos de los catálogos, sin incorporar sus acciones CRUD ni reemplazar los filtros y la paginación del historial. Los identificadores se pueden copiar desde el modal. Los detalles muestran JSON y copia explícita.

## Archivos previstos

- Crear `src/shared/utils/auditModel.js` y `auditComparison.js`: validación y comparación reutilizables.
- Crear `src/modules/navigation/services/navigationHistoryService.js`, `hooks/useNavigationHistory.js` y `utils/navigationHistoryModel.js`: endpoint, estado y reglas del dominio.
- Crear componentes de historial, filtros, detalles, línea de tiempo y comparación bajo `src/modules/navigation/components/`, y estilos propios junto a la página.
- Modificar `src/modules/navigation/pages/NavigationHistory.jsx` para integrar las cuatro vistas.
- Crear pruebas focalizadas `node:test` para comparación, normalización, endpoint y vistas; no agregar dependencias.

## Riesgos y aceptación

La línea de tiempo y las métricas por categoría representan solo la página visible. No se inferirá una creación por `oldValues: null`, una transición por la acción ni un actor por `recordId`. Las comparaciones ambiguas se comunicarán explícitamente.

## Implementación y límites

- `NavigationHistory.jsx` coordina cuatro vistas, selección y filtros compartidos; `NavigationHistoryControls.jsx` contiene filtros y paginación, y `NavigationHistoryViews.jsx` la tabla, línea de tiempo, detalles, comparador y simulaciones. `NavigationHistory.css` limita el estilo a la página.
- `navigationHistoryService.js` consume el endpoint documentado mediante el cliente central. `useNavigationHistory.js` cancela consultas anteriores y utiliza `collectPaginatedRecords.js` para validar las páginas. Si cambia el total, faltan registros o aparecen identificadores repetidos, se muestran los registros obtenidos sin duplicados y se advierte que pueden faltar datos. Se consulta como máximo una página adicional al intervalo inicial cuando el total aumenta.
- `auditModel.js` y `auditComparison.js` son utilidades genéricas; `navigationHistoryModel.js` concentra acciones, simulaciones, transiciones y clave `menuItemId`. Las colecciones sin clave confiable se comparan como valores completos, sin inferir identidad ni reordenamientos. Si faltan o se duplican claves, la UI señala que el resultado puede estar incompleto.
- Las fechas de agrupación se interpretan en UTC; la hora visible utiliza `formatDateTime` existente. Los filtros se calculan sobre los registros obtenidos; los indicadores de simulación y la línea de tiempo se limitan a la página visible.
- La línea de tiempo identifica la entidad y el registro en un encabezado cuando todos los eventos visibles los comparten; si no, muestra el contexto de cada evento sin atribuirlos a una misma relación.
- El catálogo de aplicaciones es obligatorio; si falla se permite reintentarlo. Los de usuarios y elementos de menú son opcionales: ante fallos se notifica y se muestran identificadores.
- La búsqueda y Excel utilizan las columnas de historial, sin buscar ni exportar `oldValues` o `newValues`. Excel incluye únicamente las columnas seleccionadas de todos los registros filtrados. No se ofrecen exportaciones JSON ni TXT. Los detalles JSON se pueden desplegar y copiar.
- El contrato no documenta un filtro por aplicación, por lo que la descarga procesa las páginas en el navegador después de seleccionar una aplicación; puede aumentar el tiempo, las peticiones y el consumo de memoria. Los eventos sin `applicationId` o `application_id` no se atribuyen a ninguna aplicación y se notifica cuántos se omitieron. La paginación no garantiza una instantánea consistente si los datos cambian sin modificar el total ni producir identificadores repetidos; para ello se requiere soporte del backend.
- El permiso específico del endpoint no figura en `API.txt`. No se modificaron backend, permisos, sesión, navegación dinámica, simulador ni árboles.

## Verificación y pendientes

- **Pendiente:** validación interactiva con sesión autorizada y conexión al endpoint real, incluidos cambios rápidos de aplicación, copia, descargas y contraste responsive. Las pruebas con datos de prueba no confirman el contrato ni el permiso efectivos del backend desplegado.
