import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Même serveur qu'en production, sans ce qui exige un compte Cloudflare (IA) ni les limites de débit.
const { build: _b, ai: _a, ratelimits: _r, ...essai } = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '')) as Record<string, unknown>;
writeFileSync('wrangler.essai.json', JSON.stringify(essai, null, 2));
const port = 8790;
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: process.env.CI ? 2 : 3, timeout: 30_000, expect: { timeout: 7_000 }, retries: 0, reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1360, height: 860 }, locale: 'fr-CA', timezoneId: 'America/Toronto', trace: 'retain-on-failure' },
  webServer: { command: `node -e "fs.rmSync('.wrangler/essai',{recursive:true,force:true})" && npx wrangler dev --local -c wrangler.essai.json --port ${port} --persist-to .wrangler/essai`, url: `http://localhost:${port}/api/accueil`, timeout: 40_000, env: { WRANGLER_SEND_METRICS: 'false' } },
});
