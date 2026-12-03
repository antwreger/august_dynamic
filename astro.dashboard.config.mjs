import { defineConfig } from 'astro/config'
import base from './astro.config.mjs'

export default defineConfig({
  ...base,
  publicDir: './astro/public',
  cacheDir: './.astro/dashboard-cache',
  outDir: './dist-dashboard',
  server: { host: '127.0.0.1' },
  vite: {
    ...base.vite,
    cacheDir: './.astro/dashboard-vite-cache',
    define: {
      ...base.vite.define,
      'import.meta.env.DASHBOARD_FRONTEND_PREVIEW': 'true',
      'import.meta.env.PUBLIC_CMS_WRITE_MODE': JSON.stringify('object'),
      'import.meta.env.VITE_API_URL': 'undefined',
    },
    server: {
      ...base.vite.server,
      proxy: {},
      strictPort: true,
      watch: { ignored: [...base.vite.server.watch.ignored, '**/dist-dashboard/**'] },
    },
  },
})
