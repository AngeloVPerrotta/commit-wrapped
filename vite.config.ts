import { defineConfig } from 'vite';

// Vite solo compila el código del navegador (src/client) a public/assets.
// El Worker lo empaqueta Wrangler por su cuenta.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'public/assets',
    emptyOutDir: true,
    sourcemap: true,
    target: 'es2022',
    rollupOptions: {
      input: { main: 'src/client/main.ts' },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
});
