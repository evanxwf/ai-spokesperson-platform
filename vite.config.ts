import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { inspectAttr } from 'plugin-inspect-react-code'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [inspectAttr(), react()],
  server: {
    port: 18888,
    allowedHosts: ['boxiaojiang.xuwenfan.tech', '.xuwenfan.tech', '.cpolar.top'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:18889',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
