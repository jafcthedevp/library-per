import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // Las pruebas contra Supabase real van aparte (`pnpm test:db`): `check` no usa red.
    exclude: ["src/**/*.db.test.ts", "node_modules/**"],
    restoreMocks: true,
    // Un `.only` olvidado dejaría sin ejecutar el resto de las pruebas.
    allowOnly: false,
  },
});
