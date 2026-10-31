import {defineConfig} from "vitest/config";

// Тесты функций гоняем бинарём vitest из КОРНЕВОГО node_modules (в functions
// своего vitest нет): `cd functions && npx vitest run`. Файлы *.test.ts
// исключены из tsc-сборки (tsconfig.json → exclude), чтобы не ломать деплой.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    globals: true,
  },
});
