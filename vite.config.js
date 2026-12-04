import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import curator from './api/curator.js'

function serveCurator(server) {
  server.middlewares.use((req, res, next) => {
    if (req.url.split('?')[0] === '/api/curator') return curator(req, res)
    next()
  })
}

export default defineConfig({
  base: './',
  plugins: [
    basicSsl(),
    react(),
    {
      name: 'chronos-curator',
      configureServer: serveCurator,
      configurePreviewServer: serveCurator,
    },
  ],
  optimizeDeps: {
    include: [
      '@trystero-p2p/mqtt',
      'jose',
      'yjs',
      'y-indexeddb',
      'three',
      'three/addons/loaders/GLTFLoader.js',
      'three/addons/utils/SkeletonUtils.js',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
  build: { target: 'esnext', chunkSizeWarningLimit: 600 },
})
