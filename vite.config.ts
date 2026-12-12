import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Project Pages use /<repo>/; user/org sites (*.github.io) use root /.
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]
const base =
  !repoName || repoName.endsWith('.github.io') ? '/' : `/${repoName}/`

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base,
})
