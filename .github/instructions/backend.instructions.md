---
applyTo: "**/*.{ts,js}"
---

# INSTRUCCIONES BACKEND

## OBJETIVO

Desarrollar y mantener servicios backend
respetando la arquitectura NestJS existente.

## TECNOLOGÍAS

- NestJS
- TypeScript
- TypeORM
- PostgreSQL
- JWT
- Swagger/OpenAPI
- REST API

## ANÁLISIS PREVIO

Antes de modificar un módulo:

1. Identifica el módulo NestJS.
2. Revisa su Controller.
3. Revisa su Service.
4. Revisa los DTOs.
5. Revisa las entidades TypeORM.
6. Revisa Guards y Decorators.
7. Revisa dependencias.
8. Revisa pruebas existentes.

No asumas nombres ni ubicaciones.

## CONTROLLERS

Los controladores deben:

- Mantener responsabilidades limitadas.
- Delegar lógica de negocio a servicios.
- Utilizar DTOs.
- Aplicar validaciones.
- Respetar Guards.
- Mantener Swagger actualizado.
- Conservar contratos públicos.

No implementes lógica compleja
directamente en controladores.

## SERVICES

Los servicios deben:

- Encapsular lógica de negocio.
- Reutilizar métodos existentes.
- Manejar errores adecuadamente.
- Respetar transacciones.
- Evitar consultas innecesarias.
- Mantener separación de responsabilidades.

## DTOs

Los DTOs deben:

- Representar contratos reales.
- Utilizar validaciones apropiadas.
- Evitar propiedades inexistentes.
- Mantener compatibilidad cuando corresponda.
- Documentarse mediante Swagger.

No agregues propiedades sin verificar
su relación con el modelo de datos.

## TYPEORM

Antes de modificar entidades:

1. Comprueba el esquema PostgreSQL.
2. Revisa relaciones.
3. Revisa índices.
4. Revisa restricciones.
5. Evalúa impacto sobre consultas.
6. Evalúa impacto sobre migraciones.

No utilices synchronize como mecanismo
de migración de producción.

## AUTORIZACIÓN

Respeta los mecanismos existentes de:

- JWT.
- Guards.
- Roles.
- Recursos.
- Permisos.
- Sesiones.

No reemplaces evaluadores de permisos
sin analizar su comportamiento actual.

## RESPUESTAS HTTP

Conserva los contratos establecidos.

Si necesitas modificarlos:

1. Identifica consumidores.
2. Evalúa compatibilidad.
3. Documenta el cambio.
4. Actualiza Swagger.
5. Actualiza pruebas.

## PRUEBAS

Prioriza:

- Pruebas unitarias.
- Pruebas de servicios.
- Pruebas de autorización.
- Pruebas de integración.
- Validación de DTOs.
- Pruebas de regresión.

## ENTREGA

Informa:

- Endpoints afectados.
- Archivos modificados.
- Contratos modificados.
- Dependencias.
- Pruebas.
- Riesgos.
