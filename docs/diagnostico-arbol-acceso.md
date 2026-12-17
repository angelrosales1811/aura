# Diagnóstico e implementación del explorador de accesos

## Diagnóstico de arquitectura

- La ruta `/usuarios/arbol_acceso` ya estaba registrada y el contenido vivía en `src/modules/users/pages/AccessTree.jsx`.
- El cliente central `apiRequest` agrega JWT, gestiona el refresco de sesión y convierte errores HTTP en `ApiError`. `usersService.getAll()` ya lista usuarios.
- `AccessTree.jsx` consultaba usuarios y `/users/{id}/access-tree`, pero su transformación anterior colocaba módulos dentro de roles. No había mapa gráfico, métricas, filtros, detalles ni exportación.
- `EntityDiagram.jsx` es un marcador de posición, no un motor de grafos reutilizable. `PageContainer`, `usersService`, `apiRequest` e iconos Lucide sí se reutilizan.
- El proyecto usa React 19, Vite 7 y Zustand. No hay React Query, motor de diagramas, árbol ni layout de grafos instalado. Hay utilerías de exportación XLSX, pero no son adecuadas para las exportaciones solicitadas TXT/JSON.
- Las pruebas existentes usan `node:test`; no se agregó un framework.

## Contrato y límites

El contrato proporcionado para `GET /api/v1/users/{id}/access-tree` contiene `user` y `applications`. Cada aplicación puede contener `menus`, `roles` y `modules`; estos últimos contienen `resources`, que contienen `permissions`. `API.txt` confirma la ruta y la autenticación JWT, pero no publica un schema de respuesta ni el permiso RBAC específico requerido por este endpoint.

La aplicación consulta el endpoint a través de `apiRequest`. No agrega autorización local ni deduce grants. Los errores 401/403/404/500 tienen mensajes específicos y el servidor continúa siendo la autoridad de acceso.

Roles asignados y módulos efectivos se representan como ramas separadas. El mapa conecta usuario→aplicación, aplicación→rol, aplicación→módulo, módulo→recurso y recurso→permiso según el árbol entregado. No se crea ninguna conexión rol→módulo. Los permisos no se ordenan ni interpretan numéricamente.

## Arquitectura implementada

1. `AccessTree.jsx` coordina usuario, aplicación, filtros, vista, selección, métricas, carga, errores y exportación. Cambiar de vista no vuelve a solicitar los datos.
2. `accessTreeServices.js` contiene la llamada autenticada al endpoint real.
3. `accessTreeModel.js` valida y normaliza la respuesta sin mutarla y deriva el árbol, el grafo, las métricas, filtros, detalles y exportación.
4. `AccessTreeViews.jsx` separa los componentes de árbol, mapa y panel de detalles. El mapa usa SVG/HTML nativo, distribución jerárquica automática y paginación progresiva de 250 nodos; no requiere una dependencia nueva.
5. `styles.css` integra ambos modos con el tema y variables existentes, incluye estados de foco y distribución responsive.

## Archivos

### Creados

- `src/modules/users/components/AccessTreeViews.jsx`: árbol accesible, mapa con zoom/ajuste/selección y panel contextual.
- `src/modules/users/services/accessTreeServices.js`: servicio para el endpoint documentado.
- `src/modules/users/utils/accessTreeModel.js`: validación, normalización, métricas, filtros, IDs contextuales y exportación.
- `src/modules/users/utils/accessTreeModel.test.js`: pruebas unitarias del modelo y servicio.
- `docs/diagnostico-arbol-acceso.md`: diagnóstico, decisiones y reporte técnico.

### Modificados

- `src/modules/users/pages/AccessTree.jsx`: selector de usuario/aplicación, resumen, herramientas, vistas y estados.
- `src/app/styles.css`: estilos y responsive para el explorador.

No se modificaron rutas, autenticación, permisos, esquema de base de datos ni dependencias.

## Métricas, búsquedas y exportación

- Las asignaciones cuentan cada aparición de permiso bajo un recurso. Los permisos distintos cuentan IDs únicos; si falta el ID, se usa una clave semántica y se reporta la observación.
- Las métricas se recalculan para la aplicación seleccionada o todas las aplicaciones.
- La búsqueda ignora mayúsculas/minúsculas y busca nombres, códigos e IDs. Mantiene ancestros y ambos modos comparten filtros.
- JSON exporta una proyección normalizada de campos del contrato, incluyendo menús, y declara su formato/origen; no copia campos adicionales como tokens. TXT separa roles asignados de accesos efectivos.
- El mapa limita la representación inicial a 250 nodos y permite mostrar más; el árbol permanece en un área desplazable.

## Verificación

- `node --test src/modules/users/utils/accessTreeModel.test.js`: **8 pruebas aprobadas** (normalización, separación de relaciones, métricas, filtros, IDs, estados vacíos, exportaciones y endpoint).
- `npm run build`: **compilación correcta**. Vite advirtió que Node instalado es 20.18.1 y recomienda 20.19+; también conserva la advertencia existente de chunk grande.
- `git diff --check`: correcto.
- `npm run lint`: no ejecutable en la configuración actual; ESLint 9 no encuentra `eslint.config.js`.

No se verificó contra un backend autenticado ni en un navegador con datos reales. El schema del endpoint debe mantenerse alineado con el contrato compartido; el OpenAPI actual no documenta ese schema.

## Ejemplo de representación

Para una aplicación `app_aim`, un rol `ADMINISTRADOR` y un módulo `Administración IAM`, el árbol muestra:

```text
ROOT
└─ Identity Access Management
   ├─ Roles asignados
   │  └─ ADMINISTRADOR
   └─ Accesos efectivos
      └─ Administración IAM
         └─ Usuarios
            └─ 777 · Acceso Total
```

El mapa conserva dos ramas desde la aplicación y no implica que `ADMINISTRADOR` haya concedido ese permiso.

## Riesgos y siguientes pasos

- Confirmar con backend el schema OpenAPI y el permiso específico para consultar árboles de otros usuarios.
- Validar ambos modos contra una respuesta real y autorizada, especialmente con cientos de nodos.
- Si el árbol supera volúmenes donde el render desplazable sea pesado, evaluar virtualización basada en mediciones.

## Mensaje de commit sugerido

- `feat(iam): explorar accesos de usuario en árbol y mapa`
- Añade árbol jerárquico y mapa RBAC con roles separados de accesos efectivos.
- Incorpora filtros, métricas, detalles contextuales y exportación TXT/JSON segura.
- Agrega pruebas de normalización y del endpoint de árbol de acceso.
