import { copyFileSync, mkdirSync, readdirSync } from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

/**
 * Builds the <capacity-chart> web component as one script,
 * dist/embed/capacity-chart.js, with the fonts beside it in dist/embed/fonts.
 * Runs after the main build (npm run build), so it must not empty dist.
 */
export default defineConfig({
  publicDir: false,
  // ASCII-only output, so text such as “don’t” survives on pages that don't declare UTF-8.
  esbuild: { charset: 'ascii' },
  build: {
    outDir: 'dist/embed',
    emptyOutDir: false,
    target: 'es2020',
    lib: {
      entry: path.resolve(__dirname, 'embed/capacity-chart.ts'),
      name: 'CapacityChart',
      formats: ['iife'],
      fileName: () => 'capacity-chart.js',
    },
  },
  plugins: [{
    name: 'copy-chart-fonts',
    closeBundle() {
      const out = path.resolve(__dirname, 'dist/embed/fonts');
      mkdirSync(out, { recursive: true });
      for (const f of readdirSync(path.resolve(__dirname, 'Fonts')).filter(f => f.endsWith('.woff2') && !f.includes('Bold'))) {
        copyFileSync(path.resolve(__dirname, 'Fonts', f), path.join(out, f));
      }
    },
  }],
});
