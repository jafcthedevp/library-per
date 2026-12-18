# 0003 · Autenticación y roles

- **Estado:** Borrador
- **Fecha:** 2026-12-15
- **Depende de:** 0002

## Problema

Para comentar, reaccionar, dar Me gusta o publicar citas, el lector necesita una cuenta.
El Estudio y los borradores deben quedar reservados al autor.

## Alcance

**Incluye:** registro e inicio de sesión con Supabase Auth, roles `reader` y `author`,
protección del Estudio y botón "Entrar" / menú de usuario.

**No incluye:** pagos, suscripciones ni perfiles públicos.

## Comportamiento

- "Entrar" abre el acceso (enlace mágico por correo; proveedores sociales en una fase posterior).
- Un visitante sin sesión puede leer todo lo publicado. Al intentar comentar, reaccionar o citar, se le pide iniciar sesión y vuelve al mismo lugar después.
- El autor ve el acceso al Estudio. Cualquier otra persona que abra `/estudio` recibe 404 (no se revela que existe).

## Seguridad

- Sesión con `@supabase/ssr` en cookies HTTP-only; `getUser()` en el servidor (no confiar en `getSession()` para decisiones de acceso).
- La sesión se refresca en `proxy.ts`: en Next 16 `middleware.ts` está obsoleto y pasó a llamarse `proxy.ts` (guía `file-conventions/proxy.md`).
- Comprobación del rol en el servidor (layout de `/estudio`, Server Actions) **y** en la base (RLS con `is_author()`). Las dos capas son obligatorias.
- El rol `author` no se puede asignar desde la app.
- Redirecciones solo a rutas internas (lista permitida) para evitar redirecciones abiertas.

## Criterios de aceptación

- [ ] Sin sesión, las acciones de escritura piden iniciar sesión y no envían nada.
- [ ] Un lector que abre `/estudio` recibe 404, en desarrollo y en producción.
- [ ] El autor puede abrir el Estudio en producción.
- [ ] Una petición directa a la API con la sesión de un lector no puede leer borradores.
- [ ] Al volver del enlace mágico, el usuario regresa a la página donde estaba.

## Decisiones

- Mientras no exista esta spec implementada, `src/app/estudio/layout.tsx` responde 404 en producción (condición sobre `NODE_ENV`). Al implementarla, esa condición se reemplaza por la comprobación de sesión y rol en el servidor, igual en desarrollo y en producción.
