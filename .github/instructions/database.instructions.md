---
applyTo: "**/*.{sql,entity.ts,migration.ts}"
---

# INSTRUCCIONES DE BASE DE DATOS

## OBJETIVO

Proteger la integridad, seguridad
y consistencia de PostgreSQL.

## TECNOLOGÍAS

- PostgreSQL.
- Supabase.
- TypeORM.
- SQL.
- Migraciones.
- Índices.
- Triggers.
- Constraints.

## REGLA PRINCIPAL

Nunca asumas el esquema de la base de datos.

Antes de modificar estructuras:

1. Consulta el esquema disponible.
2. Identifica tablas.
3. Identifica columnas.
4. Identifica tipos.
5. Identifica claves primarias.
6. Identifica claves foráneas.
7. Identifica restricciones.
8. Identifica índices.
9. Identifica triggers.
10. Identifica dependencias.

Si no existe acceso al esquema,
solicita evidencia.

## MIGRACIONES

Toda migración debe considerar:

- Estado inicial.
- Dependencias.
- Compatibilidad.
- Integridad.
- Datos existentes.
- Riesgos.
- Validaciones.
- Rollback cuando sea viable.

No ejecutes migraciones automáticamente
sobre producción.

## RELACIONES

Antes de crear o modificar relaciones:

- Comprueba cardinalidad.
- Revisa registros existentes.
- Verifica claves foráneas.
- Identifica registros huérfanos.
- Evalúa restricciones de eliminación.
- Evalúa índices necesarios.

## RBAC

Analiza especialmente relaciones entre:

- Usuarios.
- Aplicaciones.
- Roles.
- Recursos.
- Permisos.
- Módulos.
- Menús.
- Elementos de menú.

No asumas que una relación existe
únicamente porque resulta habitual
en otros sistemas RBAC.

## ELIMINACIÓN LÓGICA

Respeta el atributo active
cuando forme parte del modelo.

No utilices DELETE físico
como sustitución automática.

## OPERACIONES DESTRUCTIVAS

Requieren aprobación explícita:

- DROP.
- TRUNCATE.
- DELETE masivo.
- UPDATE masivo.
- Cambios irreversibles.
- Eliminación de restricciones.
- Eliminación de relaciones.

## CONSULTAS

Prioriza:

- Consultas parametrizadas.
- Índices apropiados.
- Transacciones.
- Restricciones declarativas.
- Integridad referencial.
- Consultas verificables.

Evita consultas N+1.

No agregues índices sin evaluar
su utilidad y costo de mantenimiento.

## VALIDACIONES

Antes de ejecutar una migración:

1. Verifica precondiciones.
2. Comprueba datos incompatibles.
3. Identifica posibles duplicados.
4. Verifica referencias.
5. Evalúa bloqueos.
6. Considera respaldos.
7. Define pruebas posteriores.

## ENTREGA

Proporciona:

- Diagnóstico.
- SQL propuesto.
- Justificación.
- Riesgos.
- Validaciones previas.
- Validaciones posteriores.
- Rollback cuando corresponda.
