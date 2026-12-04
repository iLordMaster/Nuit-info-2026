import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [basicSsl(), react()],
  optimizeDeps: {
    include: [
      '@trystero-p2p/mqtt',
      'jose',
      'yjs',
      'y-indexeddb',
      'three',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
  build: { target: 'esnext', chunkSizeWarningLimit: 600 },
})
