import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/unites/**/*.test.ts'], env: { TZ: 'America/Toronto' } } });
