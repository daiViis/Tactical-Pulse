import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        background: resolve(__dirname, 'background.html'),
        desktop: resolve(__dirname, 'desktop/index.html'),
        tracker_data_center: resolve(__dirname, 'tracker_data_center/index.html'),
        post_match: resolve(__dirname, 'post_match/index.html')
      }
    }
  }
});
