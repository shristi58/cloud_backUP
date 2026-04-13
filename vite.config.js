import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { storageApiPlugin } from './server/devApiPlugin.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  Object.assign(process.env, env);

  return {
    plugins: [react(), storageApiPlugin()],
  };
});
