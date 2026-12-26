import { defineConfig } from 'vitest/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: 'node',
    exclude: [
      '**/node_modules/**',
      '**/.next/**',
      '**/.kilo/**',
      '**/.cursor/**',
      '**/.gravitas/**',
      'astryx/**',
      'android/**',
      'mobile/**',
      'mobile-app/**',
    ],
    setupFiles: ['./test/vitest.setup.ts'],
    alias: {
      '@': path.resolve(__dirname, './'),
      'server-only': path.resolve(__dirname, './node_modules/server-only/empty.js'),
    },
  },
});
