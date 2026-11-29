import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// LOOK76 review prototypes. A plain client-rendered app, never shipped.
export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true },
});
