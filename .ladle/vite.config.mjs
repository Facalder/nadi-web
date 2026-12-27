import path from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  define: {
    'process.env': {}
  },
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), 'src')
    }
  }
})
