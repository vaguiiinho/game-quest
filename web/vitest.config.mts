import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    // getByRole sobre os SVGs do avatar passa de 5 s quando a máquina roda várias suítes juntas
    testTimeout: 15_000,
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['node_modules/**', '.next/**'],
    coverage: {
      provider: 'v8',
      include: ['{app,features,lib,components}/**/*.{ts,tsx}'],
      exclude: ['**/*.test.{ts,tsx}', 'app/layout.tsx'],
    },
  },
});
