import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Versión de esta publicación: el commit que está publicando Vercel (o la
// hora del build, si se compila en la compu). Va adentro del código
// (__APP_VERSION__) y también en /version.json. La app abierta compara las
// dos: si /version.json cambió, hay una versión nueva publicada
// (ver src/lib/useVersionNueva.js).
const VERSION = process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`

function archivoVersion() {
  return {
    name: 'archivo-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: VERSION }),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), archivoVersion()],
  define: {
    // En `npm run dev` no se revisa nada (no hay version.json).
    __APP_VERSION__: JSON.stringify(command === 'build' ? VERSION : 'dev'),
  },
}))
