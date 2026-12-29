import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function devLocalFilePlugin(): Plugin {
  return {
    name: 'atif-dev-local-file',
    apply: 'serve',
    configureServer(server) {
      if (process.env.ATIF_DEV_LOCAL !== '1') {
        return;
      }
      server.middlewares.use('/__dev_file', (req, res) => {
        try {
          const url = new URL(req.url ?? '', 'http://localhost');
          const filePath = url.searchParams.get('path');
          if (!filePath || !/\.(json|jsonl)$/i.test(filePath)) {
            res.statusCode = 403;
            res.end('Forbidden: only .json/.jsonl files are allowed');
            return;
          }
          if (!fs.existsSync(filePath)) {
            res.statusCode = 404;
            res.end('File not found');
            return;
          }
          const content = fs.readFileSync(filePath, 'utf8');
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(content);
        } catch (err) {
          res.statusCode = 500;
          res.end(String(err));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  root: path.resolve(__dirname),
  base: './',
  plugins: [react(), devLocalFilePlugin()],
  define:
    mode === 'production'
      ? { 'process.env.NODE_ENV': JSON.stringify('production') }
      : undefined,
  build: {
    outDir: path.resolve(__dirname, '../dist/webview'),
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: path.resolve(__dirname, 'src/main.tsx'),
      output: {
        format: 'iife',
        entryFileNames: 'webview.js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] ?? assetInfo.name ?? '';
          if (name.endsWith('.css')) {
            return 'webview.css';
          }
          return 'assets/[name][extname]';
        },
      },
    },
  },
}));
