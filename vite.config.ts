import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// On GitHub Actions, serve under /<repo-name>/ for project Pages.
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1]
const base = repoName ? `/${repoName}/` : '/'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base,
})
