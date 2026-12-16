# Jflores

Sitio de lectura de Jflores: libros propios y clásicos peruanos de dominio público, con
lector, Quotes, comentarios, citas y un Estudio de escritura.

## Empezar

Requisitos: Node.js 24.15 o superior y pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

## Documentación

- [`CLAUDE.md`](CLAUDE.md): reglas de desarrollo (tipado, pruebas, seguridad, git).
- [`docs/specs/`](docs/specs/README.md): especificaciones de cada funcionalidad.

## Estado

Las 7 pantallas de la maqueta están implementadas con datos de maqueta
(`src/lib/data/fixtures.ts`). La conexión a Supabase y el inicio de sesión están
especificados en `docs/specs/0002` y `0003`.
