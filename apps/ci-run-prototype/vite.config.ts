import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// LOOK119 review prototype. A plain client-rendered app with demo data and no API: it never talks to a controller.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
});
