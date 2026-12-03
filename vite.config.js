import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localChatPlugin } from './server/chat.js';

export default defineConfig({
  plugins: [react(), localChatPlugin()],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
