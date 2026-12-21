// TEMPORARY preview-only config: proxies /api to the live CloudFront backend
// so the local dev server shows real data. Deleted right after screenshots.
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  envDir: '/private/tmp/claude-501/s/810069079970/scratchpad',
  define: { 'import.meta.env.VITE_API_BASE': JSON.stringify('/api') },
  server: {
    port: 5175,
    proxy: {
      '/api': { target: 'https://d2bkm3h6exrhk5.cloudfront.net', changeOrigin: true, secure: true },
    },
  },
})
