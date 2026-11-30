import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The client build is one stylesheet and one script that makes the finished page work (website R6.2, R6.6). The pages themselves are
// rendered to static HTML by scripts/build.ts. `__CRSP_VERSION__` is the version of the latest release, set by the build.
export default defineConfig({
  plugins: [react()],
  define: { __CRSP_VERSION__: JSON.stringify(process.env['CRSP_VERSION'] ?? '0.0.0') },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    manifest: true,
    // Nothing is inlined as a data: address: the page's policy allows files from the site itself only.
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { input: 'src/client.ts' },
  },
});
