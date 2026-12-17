import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:4174', trace: 'off' },
  webServer: { command: 'npx vite build && npx vite preview --port 4174 --strictPort', port: 4174, reuseExistingServer: false, timeout: 120000 },
})
