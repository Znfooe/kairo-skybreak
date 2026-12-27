import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        'src/{motion,core,stage,reel,kestrel,foundry,emulsion,scrub,cuts}.ts': { lines: 90 },
      },
    },
  },
})
