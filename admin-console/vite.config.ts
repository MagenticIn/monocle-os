import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* No server, no proxy. 5175 because studio/ holds 5174 and
   dashboard-builder/ holds 5173. */
export default defineConfig({
  plugins: [react()],
  server: { port: 5175 },
  build: { target: 'es2022' },
});
