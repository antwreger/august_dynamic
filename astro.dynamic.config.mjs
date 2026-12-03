import { fileURLToPath } from 'node:url'
import { defineConfig } from 'astro/config'
import node from '@astrojs/node'
import base from './astro.config.mjs'

export default defineConfig({
  ...base,
  publicDir: './astro/public',
  cacheDir: './.astro/dynamic-cache',
  outDir: './dist-ssr',
  server: { host: '127.0.0.1' },
  adapter: node({ mode: 'standalone' }),
  integrations: [...base.integrations, {
    name: 'local-read-only-experiment',
    hooks: {
      'astro:config:setup': ({ addMiddleware }) => {
        addMiddleware({
          entrypoint: new URL('./astro/experiment/middleware.mjs', import.meta.url),
          order: 'pre',
        })
      },
      'astro:route:setup': ({ route }) => {
        if (route.component.startsWith('astro/pages/') && route.component !== 'astro/pages/404.astro') {
          route.prerender = false
        }
      },
    },
  }],
  vite: {
    ...base.vite,
    cacheDir: './.astro/dynamic-vite-cache',
    define: { 'import.meta.env.DYNAMIC_EXPERIMENT': 'true' },
    plugins: [...base.vite.plugins, {
      name: 'disable-cms-editor',
      enforce: 'pre',
      load(id) {
        const editor = fileURLToPath(new URL('./astro/islands/LocalCms.jsx', import.meta.url))
        if (id.split('?')[0] === editor) return 'export default function DisabledCms() { return null }'
      },
    }],
    server: { ...base.vite.server, proxy: {}, strictPort: true },
  },
})
