import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

/**
 * Component tests only. The package's OTHER suite (icon SVG transform, timeline geometry) stays a
 * chain of esbuild-bundled Node scripts run by `test:icons` — those assert pure logic and need no
 * DOM. This runner is for React components that must actually render and be interacted with, so it
 * is scoped to `test/*.test.tsx` and runs under jsdom. `npm test` runs both.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    include: ['test/**/*.test.tsx'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['test/setup.ts'],
    restoreMocks: true,
  },
})
