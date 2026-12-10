# Análisis previo: homologación de columnas

## Arquitectura actual

Las páginas Applications, Roles, Modules, Resources y Permissions configuran
`EntityPage`; su tab de catálogo renderiza `CatalogPage`, que obtiene datos con
`useCatalogCrud` y los presenta en `CatalogTable`. `CatalogTable` genera las
columnas a partir de los registros y del esquema de escritura, resuelve
etiquetas localmente, persiste columnas visibles en `localStorage` por catálogo
y conserva búsqueda, ordenamiento, paginación y exportación. El selector
"Columnas visibles" está en `CatalogToolbar`.

`GenericEntityTable` es otro renderizador, usado solo como fallback cuando una
entidad no configura un catálogo. No es el componente que alimenta las cinco
páginas de Administration.

## Evidencia de datos y fechas

`API.txt` documenta nombres reales como `applicationId`, `internal_name`,
`external_name`, `active`, `created_by`, `created_at`, `updated_by`,
`updated_at`, `ip_creation`, `ip_update`, `internal_name_item` y
`external_name_item`. La especificación marca las fechas `date-time`; el
cliente no transforma los objetos antes de renderizar la tabla.

## Componentes afectados

- `CatalogTable`: metadatos/orden/etiquetas, columnas disponibles y
  predeterminadas, persistencia compatible y presentación de fechas.
- `GenericEntityTable`: reutilización del orden, etiquetas y formateadores.
- `CellValueModal`: presentación coherente de los valores de fecha ampliados.
- Nuevas configuraciones/utilidades compartidas y configuración específica de
  Administration.

## Dependencias

Se reutilizan React, `Intl.DateTimeFormat` y la infraestructura de pruebas
integrada de Node (`node:test`). No se requiere una dependencia nueva.

## Riesgos

- Los DTO documentados mezclan `camelCase` y `snake_case`; se conservan las
  claves originales y se reconocen alias visuales explícitos.
- No todos los endpoints contienen auditoría ni los mismos campos. Las
  columnas se derivan de la unión de propiedades realmente recibidas; las
  configuraciones solo clasifican/etiquetan y no generan columnas.
- `localStorage` contiene arrays de claves de versiones anteriores. Se leerán
  como preferencias heredadas y se escribirán en formato versionado sin
  descartar claves ausentes temporalmente.
- Una fecha sin zona horaria es ambigua; se mostrará como inválida (`—`) en
  lugar de asumir UTC o la zona local.
- No hay pruebas de aplicación ni acceso autenticado a endpoints en el
  workspace. La validación usará fixtures identificados y la especificación
  OpenAPI disponible.

## Estrategia y compatibilidad

Centralizar diccionarios, grupos de orden, campos sensibles y fechas; derivar
metadatos puros de las propiedades reales; añadir overrides parciales por
catálogo; y aplicar el formateo solo al texto renderizado. La búsqueda,
ordenamiento, exportación, selección de aplicación, formularios, acciones y
objetos API mantienen las claves y valores originales. Las preferencias
anteriores por entidad se migran de forma compatible.
