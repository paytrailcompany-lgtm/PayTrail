import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

export default defineConfig({
  // Relative base ensures assets resolve reliably inside Capacitor's local WebView bundle.
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    // Ensure a single React 19 instance when importing shared UI from ../components/ui
    dedupe: ['react', 'react-dom'],
    alias: {
      '@mobile': path.resolve(__dirname, './src'),
      '@': repoRoot,
      react: path.resolve(repoRoot, 'node_modules/react'),
      'react-dom': path.resolve(repoRoot, 'node_modules/react-dom'),
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: [repoRoot],
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022',
  },
});
