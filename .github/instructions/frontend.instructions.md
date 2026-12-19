---
applyTo: "**/*.{jsx,tsx,html,css,scss}"
---

# INSTRUCCIONES FRONTEND

## OBJETIVO

Desarrollar interfaces empresariales
modulares, reutilizables y seguras.

## TECNOLOGÍAS

- React.
- Angular.
- JavaScript.
- TypeScript.
- HTML.
- CSS.
- SCSS.
- REST API.
- Lucide Icons.

## ANÁLISIS

Antes de modificar una vista:

1. Identifica el módulo.
2. Revisa los componentes.
3. Revisa servicios.
4. Revisa hooks o mecanismos de estado.
5. Revisa rutas.
6. Revisa permisos.
7. Revisa estilos existentes.
8. Identifica componentes reutilizables.

No dupliques funcionalidades existentes.

## DISEÑO VISUAL

Respeta el sistema visual existente.

Preferencias generales del proyecto:

- Tema oscuro.
- Azul marino.
- Tonos azules corporativos.
- Contraste cómodo.
- Tipografía moderna.
- Apariencia empresarial.
- Transparencias moderadas.
- Efectos cristal discretos.
- Evitar colores neón excesivos.

Estas preferencias no autorizan
rediseñar componentes fuera de alcance.

Conserva los fondos dinámicos existentes.

## COMPONENTES

Los componentes deben:

- Tener responsabilidades claras.
- Ser reutilizables cuando corresponda.
- Evitar duplicación.
- Mantener nombres consistentes.
- Separar presentación y lógica.
- Respetar la arquitectura del framework.

## ESTADOS

Implementa cuando corresponda:

- Loading.
- Empty.
- Error.
- Success.
- Disabled.

Evita interfaces que fallen silenciosamente.

## API

No inventes endpoints.

No supongas estructuras JSON.

Revisa los contratos reales.

Centraliza las llamadas HTTP según
la arquitectura existente.

No dupliques clientes HTTP.

## RBAC

La interfaz debe respetar:

- Roles.
- Recursos.
- Permisos.
- Navegación autorizada.
- Acciones permitidas.

No utilices únicamente ocultamiento
visual como mecanismo de seguridad.

El backend debe validar la autorización.

## NAVEGACIÓN

Si existe navegación dinámica:

- Respeta los datos retornados por la API.
- No dupliques configuraciones estáticas.
- Utiliza los identificadores reales.
- Respeta jerarquías.
- Respeta permisos.
- Maneja ausencia de menús.

## ICONOS

Cuando se utilice Lucide:

- Respeta la librería instalada.
- Verifica nombres de iconos.
- Reutiliza el resolvedor existente.
- Implementa fallback seguro.
- No agregues librerías duplicadas.

## ACCESIBILIDAD

Considera:

- Navegación por teclado.
- Contraste.
- Etiquetas accesibles.
- Estados de foco.
- Mensajes de error.
- Diseño responsivo.

## VALIDACIÓN

Comprueba:

- Compilación.
- Lint.
- Renderizado.
- Estados de carga.
- Manejo de errores.
- Permisos.
- Navegación.
- Compatibilidad responsiva.

## ENTREGA

Informa:

- Componentes modificados.
- Servicios afectados.
- Cambios visuales.
- Contratos utilizados.
- Pruebas ejecutadas.
- Riesgos.
- Estado de la tarea.
