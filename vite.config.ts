import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: { rolldownOptions: { input: ['index.html', 'about.html'] } },
  test: { include: ['test/**/*.test.ts'] },
});
