import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./web', import.meta.url));
const output = fileURLToPath(new URL('../static/party', import.meta.url));

export default defineConfig({
  root,
  base: '/christmas/assets/',
  build: {
    target: 'es2020',
    outDir: output,
    emptyOutDir: true,
    assetsDir: 'bundles',
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./web/index.html', import.meta.url)),
        display: fileURLToPath(new URL('./web/display.html', import.meta.url)),
      },
    },
  },
});
