import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { readDevCertificate } from './devCertificate.ts'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  plugins: [react()],
  server: {
    // The API accepts browser calls only from this origin, so stop if the port is busy instead of using another.
    port: 5173,
    strictPort: true,
    // Builds and tests start no server, so they need no certificate. "vite preview" uses this one too.
    https: command === 'serve' && mode !== 'test' ? readDevCertificate() : undefined,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    // A fake address, so tests never depend on a local .env file or call the real API.
    env: { VITE_API_BASE_URL: 'http://api.test' },
    // Each test starts with the real globals and environment.
    unstubGlobals: true,
    unstubEnvs: true,
  },
}))
