import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command }) => ({
  // Cloud development previews use /; the GitHub Pages build keeps its subpath.
  base: command === 'serve' ? '/' : '/marketing-course/',
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  plugins: [react(), tailwindcss()],
}))
