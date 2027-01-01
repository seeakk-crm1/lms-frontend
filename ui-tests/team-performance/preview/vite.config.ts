// Dev-only preview of the dashboard with mocked data. Run from the lms-frontend folder:
//   npx vite --config ui-tests/team-performance/preview/vite.config.ts
// Not part of the app bundle. The API address never resolves, and the mock answers every call in the browser.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../');

export default defineConfig({
  root: app,
  envDir: path.join(app, 'ui-tests/team-performance/preview'),
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify('http://mock.invalid/api'),
    'import.meta.env.VITE_SOCKET_URL': JSON.stringify('http://mock.invalid'),
  },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(app, 'src') } },
  server: { host: '127.0.0.1', port: 5181, strictPort: false, fs: { allow: [app] } },
});
