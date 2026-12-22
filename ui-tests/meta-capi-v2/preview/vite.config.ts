// Dev-only preview server for the Lead Quality section with mocked data. Run from the lms-frontend folder.
// Not imported by the app bundle. VITE_API_URL points at a host that never resolves, and the mock adapter answers every call.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, '../../../');

export default defineConfig({
  // The root is the app folder so Tailwind scans src/ for classes. The page is ui-tests/meta-capi-v2/preview/index.html.
  root: app,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(app, 'src') } },
  server: { host: '127.0.0.1', port: 5179, strictPort: false, fs: { allow: [app] } },
});
