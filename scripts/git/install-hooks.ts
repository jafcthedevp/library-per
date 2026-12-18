/**
 * Activa los hooks versionados de `.githooks/` (se ejecuta solo con `pnpm install`).
 * Fuera de un repositorio git (por ejemplo, el build de una plataforma de despliegue)
 * no hay hooks que activar: lo dice y termina sin error.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const HOOKS_DIR = ".githooks";

if (!existsSync(path.join(process.cwd(), ".git"))) {
  console.warn("Sin repositorio git: no se activan los hooks de .githooks/.");
} else {
  execFileSync("git", ["config", "core.hooksPath", HOOKS_DIR], {
    stdio: "inherit",
  });
  console.warn(
    `Hooks de git activos desde ${HOOKS_DIR}/ (pre-commit: pnpm check).`,
  );
}
