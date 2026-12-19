---
applyTo: "**/*.{ts,tsx,js,jsx}"
---

# INSTRUCCIONES DE SEGURIDAD IAM/RBAC

## OBJETIVO

Preservar la seguridad de autenticación,
autorización, sesiones y permisos.

## PRINCIPIOS

Aplicar:

- Mínimo privilegio.
- Denegación por defecto.
- Separación de responsabilidades.
- Validación en backend.
- Trazabilidad.
- Integridad.
- Defensa en profundidad.

## AUTENTICACIÓN

No debilites:

- Validación JWT.
- Firmas.
- Expiración.
- Validación de sesiones.
- Protección de credenciales.

No registres tokens completos.

## AUTORIZACIÓN

Antes de modificar permisos:

1. Identifica el recurso.
2. Identifica el permiso solicitado.
3. Identifica el evaluador existente.
4. Revisa Guards.
5. Revisa el token.
6. Revisa consumidores frontend.
7. Evalúa compatibilidad.
8. Define pruebas.

No supongas que los códigos de permisos
son comparables numéricamente.

Comprueba primero las reglas del dominio.

## MULTIAPLICACIÓN

Verifica el aislamiento entre aplicaciones.

No permitas que permisos de una aplicación
se apliquen a otra sin una regla explícita.

## SESIONES

Respeta:

- Expiración.
- Revocación.
- Validación.
- Auditoría.
- Asociación con usuarios.

## FRONTEND

La visibilidad de una acción no garantiza
que el usuario esté autorizado.

El backend debe validar todas
las operaciones protegidas.

## AUDITORÍA

No elimines trazabilidad existente.

Registra eventos relevantes siguiendo
los mecanismos establecidos.

Evita incluir información sensible.

## PRUEBAS

Considera:

- Usuario sin autenticación.
- Usuario sin permisos.
- Permisos insuficientes.
- Acceso entre aplicaciones.
- Token expirado.
- Sesión revocada.
- Recursos inexistentes.
- Operaciones no autorizadas.

## RESTRICCIONES

No modifiques políticas de seguridad
sin explicar el impacto.

No desactives Guards para facilitar pruebas.

No introduzcas bypass temporales.

No cambies reglas de permisos sin
evidencia de su comportamiento actual.

No ignores alertas de seguridad existentes.

## ENTREGA

Proporciona:

- Cambios en políticas de seguridad.
- Justificación de modificaciones.
- Pruebas realizadas.
- Riesgos identificados.
- Evidencia de cumplimiento de restricciones.
- Estado de la tarea.
